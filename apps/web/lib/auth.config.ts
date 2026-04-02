import type { NextAuthConfig } from 'next-auth';
import MicrosoftEntraID from 'next-auth/providers/microsoft-entra-id';
import Credentials from 'next-auth/providers/credentials';

const isDev = process.env.NODE_ENV === 'development';
const hasAzureConfig = process.env.AZURE_AD_CLIENT_ID && process.env.AZURE_AD_CLIENT_ID !== 'your-client-id';

/**
 * Edge-safe Auth.js config (no database adapter).
 * Used by middleware and re-exported by auth.ts with PrismaAdapter added.
 */
export default {
  providers: [
    ...(hasAzureConfig
      ? [
          MicrosoftEntraID({
            clientId: process.env.AZURE_AD_CLIENT_ID!,
            clientSecret: process.env.AZURE_AD_CLIENT_SECRET!,
            issuer: process.env.AZURE_AD_TENANT_ID
              ? `https://login.microsoftonline.com/${process.env.AZURE_AD_TENANT_ID}/v2.0`
              : undefined,
            authorization: {
              params: {
                scope: 'openid profile email User.Read.All Channel.ReadBasic.All offline_access',
              },
            },
            profile(profile) {
              return {
                id: profile.oid,
                name: profile.name,
                email: profile.email,
              };
            },
          }),
        ]
      : []),
    ...(isDev
      ? [
          Credentials({
            name: 'Dev Login',
            credentials: {
              name: { label: 'Name', type: 'text', placeholder: 'Dev User' },
            },
            authorize(credentials) {
              return {
                id: 'dev-user-001',
                name: (credentials?.name as string) || 'Dev User',
                email: 'dev@briq.local',
              };
            },
          }),
        ]
      : []),
  ],
  pages: {
    signIn: '/sign-in',
  },
} satisfies NextAuthConfig;
