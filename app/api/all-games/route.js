import { NextResponse } from 'next/server';
import { auth0 } from '@/lib/auth0';
import supabaseAdmin from '@/lib/supabase-admin';
import { getSessionApplicationIdentity } from '@/lib/application-identity';

export const dynamic = 'force-dynamic';

export async function GET(request) {
    try {
        const applicationUserId = await getSessionApplicationIdentity(auth0);
        if (!applicationUserId) {
            return NextResponse.json({ message: 'Authentication required' }, { status: 401 });
        }

        const { data: allGames, error: allError } = await supabaseAdmin
            .from('games')
            .select('id, player_name, score, time, created_at')
            .eq('user_id', applicationUserId)
            .order('created_at', { ascending: false })
            .limit(10);

        if (allError) throw allError;

        return NextResponse.json({
            success: true,
            data: {
                all_games: allGames || [],
                count: allGames?.length || 0
            }
        }, {
            headers: {
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                'Pragma': 'no-cache',
                'Expires': '0'
            }
        });
    } catch (error) {
        console.error('Error in all games route:', error);
        return NextResponse.json({ 
            success: false,
            message: 'Error retrieving games data',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        }, { status: 500 });
    }
}
