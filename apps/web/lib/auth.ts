import NextAuth from 'next-auth';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { prisma } from './prisma';
import authConfig from './auth.config';

const isDev = process.env.NODE_ENV === 'development';

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  session: {
    // Credentials provider requires JWT strategy (no database session created)
    // In production with Entra ID only, database strategy is used automatically
    strategy: isDev ? 'jwt' : 'database',
  },
  callbacks: {
    jwt({ token, user }) {
      if (user) token.id = user.id;
      return token;
    },
    session({ session, user, token }) {
      // JWT sessions use token; database sessions use user
      session.user.id = (user?.id ?? token?.id) as string;
      return session;
    },
  },
});
