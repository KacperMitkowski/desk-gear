// Connection string dla Prisma CLI (migrate / studio / seed): pierwsza ustawiona (niepusta)
// z DIRECT_DATABASE_URL, DATABASE_URL_UNPOOLED, DATABASE_URL.
export function prismaCliUrl(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  return env.DIRECT_DATABASE_URL || env.DATABASE_URL_UNPOOLED || env.DATABASE_URL || undefined
}
