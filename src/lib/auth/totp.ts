import { verifySync } from "otplib";

export const TOTP_PERIOD = 30;

// Renvoie le pas de temps accepté, ou null. `lastStep` bloque le rejeu d'un code déjà utilisé.
export function checkTotp(secret: string, code: string, lastStep: number | null, now = Date.now()): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const result = verifySync({ secret, token: code, epochTolerance: TOTP_PERIOD, epoch: Math.floor(now / 1000) });
  if (!result.valid) return null;
  const step = Math.floor(now / 1000 / TOTP_PERIOD) + result.delta;
  return lastStep !== null && step <= lastStep ? null : step;
}
