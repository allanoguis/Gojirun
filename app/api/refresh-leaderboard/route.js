import { NextResponse } from 'next/server';
import supabaseAdmin from '@/lib/supabase-admin';
import { getLeaderboard } from '@/lib/leaderboard';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const { leaderboard } = await getLeaderboard(supabaseAdmin);
        return NextResponse.json({
            success: true,
            data: { leaderboard, count: leaderboard.length },
        }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
        console.error('Error in refresh route:', error);
        return NextResponse.json({
            success: false,
            message: 'Error refreshing leaderboard',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined,
        }, { status: 500 });
    }
}
