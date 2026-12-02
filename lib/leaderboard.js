const GUEST_USER_ID = '000000';
const BATCH_SIZE = 500;

export function periodStart(timeFilter, now = new Date()) {
    if (timeFilter === 'all') return null;
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    if (timeFilter === 'month') {
        start.setUTCDate(1);
    } else if (timeFilter === 'week') {
        start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
    } else {
        throw new Error('Invalid time filter');
    }
    return start.toISOString();
}

export function aggregateLeaderboard(games, search = '') {
    const players = new Map();

    for (const game of games) {
        // Guest games share one database user; their names are the only available distinction.
        const key = game.user_id === GUEST_USER_ID
            ? JSON.stringify(['guest', game.player_name])
            : JSON.stringify(['user', game.user_id]);
        let player = players.get(key);
        if (!player) {
            player = {
                player_id: game.user_id,
                player_name: game.player_name,
                score: game.score,
                best_time: null,
                games_played: 0,
            };
            players.set(key, player);
        }
        player.score = Math.max(player.score, game.score);
        player.games_played += 1;
        if (typeof game.time === 'number' && Number.isFinite(game.time) && game.time >= 0) {
            player.best_time = player.best_time === null ? game.time : Math.min(player.best_time, game.time);
        }
    }

    const term = search.trim().toLowerCase();
    return [...players.values()]
        .filter(player => player.player_name.toLowerCase().includes(term))
        .sort((a, b) => b.score - a.score || a.player_name.localeCompare(b.player_name) || a.player_id.localeCompare(b.player_id));
}

export async function getLeaderboard(supabase, { page = 1, limit = 10, offset: requestedOffset, timeFilter = 'all', search = '' } = {}) {
    const now = new Date();
    const start = periodStart(timeFilter, now);
    const games = [];

    for (let offset = 0; ; offset += BATCH_SIZE) {
        let query = supabase.from('games')
            .select('id, user_id, player_name, score, time, created_at')
            .lte('created_at', now.toISOString())
            .order('created_at', { ascending: false })
            .order('id', { ascending: false })
            .range(offset, offset + BATCH_SIZE - 1);
        if (start) query = query.gte('created_at', start);
        const { data, error } = await query;
        if (error) throw error;
        games.push(...data);
        if (data.length < BATCH_SIZE) break;
    }

    const players = aggregateLeaderboard(games, search);
    const offset = requestedOffset ?? (page - 1) * limit;
    const leaderboard = players.slice(offset, offset + limit);
    const userIds = [...new Set(leaderboard.map(player => player.player_id).filter(id => id !== GUEST_USER_ID))];
    const profiles = new Map();
    if (userIds.length) {
        const { data, error } = await supabase.from('users')
            .select('user_id, profile_image_url')
            .in('user_id', userIds);
        if (error) throw error;
        for (const user of data) profiles.set(user.user_id, user.profile_image_url);
    }

    return {
        leaderboard: leaderboard.map(player => ({
            ...player,
            profile_image_url: profiles.get(player.player_id) || null,
        })),
        pagination: {
            total: players.length,
            page,
            limit,
            hasMore: offset + limit < players.length,
            hasNext: offset + limit < players.length,
        },
        filters: { timeFilter, search, applied: Boolean(search || timeFilter !== 'all') },
    };
}
