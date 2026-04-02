import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getGraphToken, listChannels } from '@/lib/graph';

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const teamId = searchParams.get('teamId');
  if (!teamId || teamId.trim().length === 0) {
    return NextResponse.json({ error: 'Missing teamId parameter' }, { status: 400 });
  }

  const token = await getGraphToken(session.user.id);
  if (!token) {
    return NextResponse.json({ error: 'No Graph API token available' }, { status: 500 });
  }

  const channels = await listChannels(teamId.trim(), token);
  return NextResponse.json(channels);
}
