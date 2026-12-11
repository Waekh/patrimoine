import { db } from "@/lib/db";

export const MAX_FAILURES = 5;
export const WINDOW_MS = 15 * 60 * 1000;

// Compte unique : le verrou est global, ce qui est acceptable car Atlas n'écoute que sur la machine locale.
export async function isLocked(now = new Date()) {
  const since = new Date(now.getTime() - WINDOW_MS);
  return (await db.authFailure.count({ where: { at: { gte: since } } })) >= MAX_FAILURES;
}

export async function recordFailure(reason: string) {
  await db.authFailure.create({ data: {} });
  await db.auditLog.create({ data: { action: "auth.failure", detail: reason } });
}

export const clearFailures = () => db.authFailure.deleteMany();
