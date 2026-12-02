import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregateLeaderboard, getLeaderboard, periodStart } from './leaderboard.js';

const game = (user_id, player_name, score, time = null) => ({ user_id, player_name, score, time });

test('groups signed-in games by ID and named guests separately', () => {
    const players = aggregateLeaderboard([
        game('user-a', 'Same name', 10, 0),
        game('user-b', 'Same name', 20, 12),
        game('user-a', 'Old name', 30, null),
        game('000000', 'Guest A', 5, null),
        game('000000', 'Guest B', 7, 8),
    ]);
    assert.equal(players.length, 4);
    assert.deepEqual(players.find(player => player.player_id === 'user-a'), {
        player_id: 'user-a', player_name: 'Same name', score: 30, best_time: 0, games_played: 2,
    });
    assert.equal(players.filter(player => player.player_id === '000000').length, 2);
    assert.equal(aggregateLeaderboard([game('user-a', 'Name', 10)], 'name').length, 1);
});

test('calculates UTC calendar week and month boundaries', () => {
    const now = new Date('2026-12-06T23:00:00Z');
    assert.equal(periodStart('week', now), '2026-11-30T00:00:00.000Z');
    assert.equal(periodStart('month', now), '2026-12-01T00:00:00.000Z');
    assert.equal(periodStart('all', now), null);
    assert.throws(() => periodStart('year', now));
});

function mockSupabase(games, users) {
    const queries = [];
    return {
        queries,
        from(table) {
            const state = { table, fields: '', start: 0, end: Infinity, minimum: null, maximum: null };
            queries.push(state);
            const query = {
                select(fields) { state.fields = fields; return query; },
                lte(_column, value) { state.maximum = value; return query; },
                gte(_column, value) { state.minimum = value; return query; },
                order() { return query; },
                range(start, end) { state.start = start; state.end = end; return query; },
                in(_column, ids) { state.ids = ids; return query; },
                then(resolve) {
                    const rows = table === 'games'
                        ? games.filter(row => (!state.minimum || row.created_at >= state.minimum) && row.created_at <= state.maximum).slice(state.start, state.end + 1)
                        : users.filter(row => state.ids.includes(row.user_id));
                    return Promise.resolve({ data: rows, error: null }).then(resolve);
                },
            };
            return query;
        },
    };
}

test('reads all batches, paginates, and never returns emails', async () => {
    const games = Array.from({ length: 501 }, (_, i) => ({
        id: String(i), user_id: `user-${i}`, player_name: `Player ${i}`, score: i,
        time: i === 500 ? 15 : null, created_at: '2025-01-01T00:00:00.000Z',
    }));
    const supabase = mockSupabase(games, [{ user_id: 'user-500', profile_image_url: '/avatar.png', email: 'private@example.com' }]);
    const result = await getLeaderboard(supabase, { limit: 1 });
    assert.equal(result.pagination.total, 501);
    assert.equal(result.pagination.hasNext, true);
    assert.equal(result.leaderboard[0].score, 500);
    assert.equal(result.leaderboard[0].best_time, 15);
    assert.equal(result.leaderboard[0].profile_image_url, '/avatar.png');
    assert.equal('email' in result.leaderboard[0], false);
    assert.equal(supabase.queries.filter(query => query.table === 'games').length, 2);
    assert.equal(supabase.queries.find(query => query.table === 'users').fields, 'user_id, profile_image_url');
    const lastPage = await getLeaderboard(supabase, { page: 501, limit: 1 });
    assert.equal(lastPage.pagination.hasMore, false);
    assert.equal(lastPage.leaderboard[0].score, 0);
});

test('applies time filtering before aggregation and supports arbitrary offsets', async () => {
    const now = new Date();
    const thisMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
    const games = [
        { ...game('a', 'A', 10, 20), id: '1', created_at: thisMonth },
        { ...game('a', 'A', 99, 5), id: '2', created_at: '2000-01-01T00:00:00.000Z' },
        { ...game('b', 'B', 8), id: '3', created_at: thisMonth },
    ];
    const supabase = mockSupabase(games, []);
    const result = await getLeaderboard(supabase, { timeFilter: 'month', limit: 1, offset: 1 });
    assert.equal(result.pagination.total, 2);
    assert.equal(result.leaderboard[0].player_name, 'B');
    assert.equal(result.pagination.hasNext, false);
});
