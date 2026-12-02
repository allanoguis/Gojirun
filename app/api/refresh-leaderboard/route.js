import { NextResponse } from 'next/server';
import supabaseAdmin from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export async function GET(request) {
    try {
        const { data: leaderboard, error: leaderboardError } = await supabaseAdmin
            .rpc('get_leaderboard', {
                p_limit: 10,
                p_offset: 0,
                p_search: null,
                p_period: 'all'
            });

        if (leaderboardError) throw leaderboardError;

        return NextResponse.json({
            success: true,
            data: {
                leaderboard: (leaderboard || []).map(({ total_count, ...entry }) => entry),
                count: leaderboard?.length || 0
            }
        });
    } catch (error) {
        console.error('Error in refresh route:', error);
        return NextResponse.json({ 
            success: false,
            message: 'Error refreshing leaderboard',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }, { status: 500 });
    }
}
