import { prisma } from '@/lib/prisma';

const GRAPH_BASE = 'https://graph.microsoft.com/v1.0';

export interface GraphUser {
  id: string;
  displayName: string;
  email: string;
}

export interface GraphChannel {
  id: string;
  displayName: string;
}

/**
 * Gets the Microsoft Graph API access token for a user from their Auth.js account record.
 */
export async function getGraphToken(userId: string): Promise<string | null> {
  const account = await prisma.account.findFirst({
    where: { userId, provider: 'microsoft-entra-id' },
    select: { access_token: true },
  });
  return account?.access_token ?? null;
}

/**
 * Searches for users in the organisation using Microsoft Graph API.
 * Returns users matching the display name or email prefix.
 */
export async function searchUsers(
  query: string,
  accessToken: string
): Promise<GraphUser[]> {
  const encodedQuery = encodeURIComponent(query);
  const url = `${GRAPH_BASE}/users?$filter=startswith(displayName,'${encodedQuery}') or startswith(mail,'${encodedQuery}')&$top=10&$select=id,displayName,mail&$count=true`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ConsistencyLevel: 'eventual',
    },
  });

  if (!response.ok) {
    throw new Error(`Graph API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  const users: Array<{ id: string; displayName: string; mail?: string }> = data.value ?? [];

  return users.map((u) => ({
    id: u.id,
    displayName: u.displayName,
    email: u.mail ?? '',
  }));
}

/**
 * Lists channels for a given Teams team using Microsoft Graph API.
 */
export async function listChannels(
  teamId: string,
  accessToken: string
): Promise<GraphChannel[]> {
  const url = `${GRAPH_BASE}/teams/${encodeURIComponent(teamId)}/channels?$select=id,displayName`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Graph API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  const channels: Array<{ id: string; displayName: string }> = data.value ?? [];

  return channels.map((c) => ({
    id: c.id,
    displayName: c.displayName,
  }));
}
