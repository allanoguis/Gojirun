import { NextResponse } from 'next/server';
import supabaseAdmin from '@/lib/supabase-admin';
import { getLeaderboard } from '@/lib/leaderboard';

export const dynamic = 'force-dynamic';

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);
        const page = Math.max(1, parseInt(searchParams.get('page'), 10) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit'), 10) || 10));
        const timeFilter = searchParams.get('timeFilter') || 'all';
        const search = (searchParams.get('search') || '').trim().slice(0, 100);

        if (!['all', 'week', 'month'].includes(timeFilter)) {
            return NextResponse.json({ success: false, message: 'Invalid time filter' }, { status: 400 });
        }

        const data = await getLeaderboard(supabaseAdmin, { page, limit, timeFilter, search });
        return NextResponse.json({ success: true, data }, {
            headers: {
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                'Pragma': 'no-cache',
                'Expires': '0',
            },
        });
    } catch (error) {
        console.error('Error in leaderboard route:', error);
        return NextResponse.json({
            success: false,
            message: 'Error retrieving leaderboard',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined,
        }, { status: 500 });
    }
}
