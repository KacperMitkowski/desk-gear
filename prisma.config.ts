// Prisma 7 zastąpiło `url = env("DATABASE_URL")` w schemacie tym plikiem.
// CLI (migrate / db push / studio / seed) czyta connection string z `datasource.url`.
// Runtime PrismaClient dalej dostaje swój `PrismaPg` adapter w `lib/db/prisma.ts`.
//
// Używamy `@next/env` (a nie `dotenv`) żeby Prisma CLI widział TĘ SAMĄ hierarchię env files
// co `next dev`/`next build`: .env.local → .env.<env>.local → .env.<env> → .env.

import { loadEnvConfig } from "@next/env"
import { defineConfig } from "prisma/config"

import { prismaCliUrl } from "./lib/db/prisma-cli-url"

loadEnvConfig(process.cwd())

// Prisma CLI używa pierwszego ustawionego z DIRECT_DATABASE_URL, DATABASE_URL_UNPOOLED,
// DATABASE_URL (R5), bez Neon poolera — pooler nie wspiera session-level operations / advisory
// locks których migrate potrzebuje. DATABASE_URL_UNPOOLED (D3) wstrzykuje integracja Neon-Managed
// w preview (nie ustawia DIRECT_DATABASE_URL, a URL gałęzi różni się per PR). Ostatni fallback
// to DATABASE_URL dla środowisk bez poolera (CI z lokalnym postgres-em).
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: prismaCliUrl(),
  },
  migrations: {
    seed: "tsx prisma/seed.ts",
  },
})
