import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/security/crypto";
import { isSessionAlive, MAX_AGE_MS } from "@/lib/security/session-policy";

export const SESSION_COOKIE = "atlas_session";

export async function createSession(userId: string) {
  const token = randomToken();
  const now = new Date();
  await db.session.create({
    data: {
      id: sha256(token),
      userId,
      expiresAt: new Date(now.getTime() + MAX_AGE_MS),
      userAgent: (await headers()).get("user-agent")?.slice(0, 200),
    },
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/",
    maxAge: MAX_AGE_MS / 1000,
  });
}

export async function getSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { id: sha256(token) } });
  if (!session) return null;
  if (!isSessionAlive(session)) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  await db.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
  return session;
}

// À appeler dans chaque page, action et route protégée : le proxy ne fait qu'un contrôle optimiste.
export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: sha256(token) } });
  store.delete(SESSION_COOKIE);
}

export async function destroyAllSessions() {
  await db.session.deleteMany();
  (await cookies()).delete(SESSION_COOKIE);
}
