export const IDLE_MS = 15 * 60 * 1000; // verrouillage après 15 min d'inactivité
export const MAX_AGE_MS = 12 * 60 * 60 * 1000; // durée de vie absolue

export function isSessionAlive(s: { lastSeenAt: Date; expiresAt: Date }, now = new Date()) {
  return s.expiresAt > now && now.getTime() - s.lastSeenAt.getTime() < IDLE_MS;
}
