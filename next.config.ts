import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Node-only packages must not be bundled into the client/server chunks
  serverExternalPackages: ['@prisma/client', 'pg', 'pdf-parse'],
};

export default nextConfig;
