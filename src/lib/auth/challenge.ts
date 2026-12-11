import "server-only";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/security/crypto";

const COOKIE = "atlas_challenge";
const TTL_MS = 5 * 60 * 1000;

export async function storeChallenge(kind: "register" | "login", challenge: string) {
  const handle = randomToken();
  await db.authChallenge.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.authChallenge.create({
    data: { id: sha256(handle), kind, challenge, expiresAt: new Date(Date.now() + TTL_MS) },
  });
  (await cookies()).set(COOKIE, handle, { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: TTL_MS / 1000 });
}

// Usage unique : le défi est supprimé dès qu'il est lu.
export async function consumeChallenge(kind: "register" | "login") {
  const store = await cookies();
  const handle = store.get(COOKIE)?.value;
  store.delete(COOKIE);
  if (!handle) return null;
  const row = await db.authChallenge.findUnique({ where: { id: sha256(handle) } });
  if (!row) return null;
  await db.authChallenge.delete({ where: { id: row.id } });
  return row.kind === kind && row.expiresAt > new Date() ? row.challenge : null;
}

export async function findEnrollToken(token: string) {
  const row = await db.authChallenge.findUnique({ where: { id: sha256(token) } });
  return row?.kind === "enroll" && row.expiresAt > new Date() ? row : null;
}
