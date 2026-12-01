import { PrismaClient } from '../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

/**
 * Prisma 7 needs a driver adapter (no-args constructor is gone).
 * The globalThis singleton survives Next.js dev hot-reloads —
 * without it every reload would open a new connection pool.
 */
const PRISMA_CLIENT_SCHEMA_VERSION = '20261206083000';
const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaSchemaVersion?: string;
};

if (process.env.NODE_ENV !== 'production' && globalForPrisma.prismaSchemaVersion !== PRISMA_CLIENT_SCHEMA_VERSION) {
  const staleClient = globalForPrisma.prisma;
  globalForPrisma.prisma = undefined;
  globalForPrisma.prismaSchemaVersion = PRISMA_CLIENT_SCHEMA_VERSION;
  if (staleClient) {
    void staleClient.$disconnect().catch((error: unknown) => {
      console.warn('could not disconnect stale Prisma client:', error);
    });
  }
}

export const prisma =
  globalForPrisma.prisma ??
  (globalForPrisma.prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
  }));
