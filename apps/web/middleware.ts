import NextAuth from 'next-auth';
import authConfig from '@/lib/auth.config';

// Edge-safe middleware — does NOT import PrismaAdapter/pg
export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  matcher: ['/dashboard/:path*', '/admin/:path*'],
};
