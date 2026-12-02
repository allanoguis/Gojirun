import { NextResponse } from 'next/server';
import supabaseAdmin from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export async function GET(request) {
    try {
        // Add cache-busting headers
        const headers = new Headers({
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0'
        });

        const { searchParams } = new URL(request.url);
        
        // Parse pagination parameters with defaults
        const page = Math.max(1, parseInt(searchParams.get('page')) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit')) || 10)); // Max 50 per page
        const offset = (page - 1) * limit;

        // Parse filter parameters
        const timeFilter = searchParams.get('timeFilter') || 'all'; // all, month, week
        const search = searchParams.get('search') || '';

        const normalizedTimeFilter = ['all', 'month', 'week'].includes(timeFilter)
            ? timeFilter
            : 'all';
        const normalizedSearch = search.trim().slice(0, 100);

        const { data, error } = await supabaseAdmin.rpc('get_leaderboard', {
            p_limit: limit,
            p_offset: offset,
            p_search: normalizedSearch || null,
            p_period: normalizedTimeFilter
        });

        if (error) throw error;

        const leaderboard = (data || []).map(({ total_count, latest_played_at, ...entry }) => entry);
        const total = data?.[0]?.total_count ? Number(data[0].total_count) : 0;

        return NextResponse.json({
            success: true,
            data: {
                leaderboard,
                pagination: {
                    total,
                    page,
                    limit,
                    hasMore: leaderboard.length === limit,
                    hasNext: (offset + limit) < total
                },
                filters: {
                    timeFilter: normalizedTimeFilter,
                    search: normalizedSearch,
                    applied: Boolean(normalizedSearch) || normalizedTimeFilter !== 'all'
                }
            }
        }, { 
            headers: {
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                'Pragma': 'no-cache',
                'Expires': '0'
            }
        });
    } catch (error) {
        console.error('Error in leaderboard route:', error);
        return NextResponse.json({ 
            success: false,
            message: 'Error retrieving leaderboard',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }, { status: 500 });
    }
}
