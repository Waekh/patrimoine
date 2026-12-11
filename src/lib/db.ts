import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "@/lib/env";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function create() {
  const url = env().databaseUrl.replace(/^file:/, "");
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });
}

// Une seule instance en dev malgré le rechargement à chaud.
export const db = globalForPrisma.prisma ?? create();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
