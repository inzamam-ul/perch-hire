import "dotenv/config"; // must stay first — loads .env for the CLI
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // env() throws when .env is missing (e.g. during a fresh npm install),
  // so use a harmless fallback instead.
  datasource: { url: process.env.DIRECT_URL || process.env.DATABASE_URL },
});
