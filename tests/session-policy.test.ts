import { describe, expect, it } from "vitest";
import { IDLE_MS, isSessionAlive, MAX_AGE_MS } from "@/lib/security/session-policy";

const now = new Date("2026-12-11T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);
const later = (ms: number) => new Date(now.getTime() + ms);

describe("politique de session", () => {
  it("garde une session active et récente", () => {
    expect(isSessionAlive({ lastSeenAt: ago(60_000), expiresAt: later(MAX_AGE_MS) }, now)).toBe(true);
  });
  it("verrouille après l'inactivité maximale", () => {
    expect(isSessionAlive({ lastSeenAt: ago(IDLE_MS), expiresAt: later(MAX_AGE_MS) }, now)).toBe(false);
  });
  it("expire à la durée de vie absolue même si active", () => {
    expect(isSessionAlive({ lastSeenAt: now, expiresAt: now }, now)).toBe(false);
  });
});
