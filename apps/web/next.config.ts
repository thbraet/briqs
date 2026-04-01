import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@briqs/db', '@briqs/services'],
};

export default nextConfig;
