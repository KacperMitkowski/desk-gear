import { PrismaPg } from "@prisma/adapter-pg"

import { env } from "@/env"
import { PrismaClient } from "@/lib/generated/prisma/client"

import { normalizeSslMode } from "./normalize-ssl-mode"

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined }

const adapter = new PrismaPg({ connectionString: normalizeSslMode(env.DATABASE_URL) })

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter })

if (env.NODE_ENV !== "production") globalForPrisma.prisma = prisma
