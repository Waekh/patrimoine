import { generateSecret, generateSync } from "otplib";
import { describe, expect, it } from "vitest";
import { checkTotp, TOTP_PERIOD } from "@/lib/auth/totp";

const secret = generateSecret();
const now = 1_800_000_000_000;
const codeAt = (ms: number) => generateSync({ secret, epoch: Math.floor(ms / 1000) });

describe("TOTP de secours", () => {
  it("accepte le code courant", () => {
    expect(checkTotp(secret, codeAt(now), null, now)).toBe(Math.floor(now / 1000 / TOTP_PERIOD));
  });
  it("tolère un pas de décalage d'horloge", () => {
    expect(checkTotp(secret, codeAt(now - TOTP_PERIOD * 1000), null, now)).not.toBeNull();
  });
  it("refuse un code trop ancien", () => {
    expect(checkTotp(secret, codeAt(now - 3 * TOTP_PERIOD * 1000), null, now)).toBeNull();
  });
  it("refuse le rejeu d'un code déjà utilisé", () => {
    const step = checkTotp(secret, codeAt(now), null, now)!;
    expect(checkTotp(secret, codeAt(now), step, now)).toBeNull();
  });
  it("refuse un format invalide", () => {
    expect(checkTotp(secret, "12345", null, now)).toBeNull();
    expect(checkTotp(secret, "abcdef", null, now)).toBeNull();
  });
});
