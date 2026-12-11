"use server";

import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { consumeChallenge, findEnrollToken, storeChallenge } from "@/lib/auth/challenge";
import { checkTotp } from "@/lib/auth/totp";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { audit } from "@/lib/security/audit";
import { decrypt, sha256 } from "@/lib/security/crypto";
import { clearFailures, isLocked, recordFailure } from "@/lib/security/lockout";
import { createSession, destroyAllSessions, destroySession, requireSession } from "@/lib/security/session";

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
const LOCKED = "Trop de tentatives. Réessaie dans 15 minutes.";
const FAILED = "Échec de l'authentification.";

const tokenSchema = z.string().min(20).max(100);

// --- Enrôlement d'une passkey (jeton émis par la CLI) ---

export async function startEnrollment(token: string): Promise<Result<Awaited<ReturnType<typeof generateRegistrationOptions>>>> {
  const enroll = await findEnrollToken(tokenSchema.parse(token));
  const user = await db.user.findFirst({ include: { passkeys: true } });
  if (!enroll || !user) return { ok: false, error: "Lien d'enrôlement invalide ou expiré. Relance `npm run atlas:enroll`." };

  const options = await generateRegistrationOptions({
    rpName: "Atlas",
    rpID: env().rpID,
    userName: "atlas",
    userID: new TextEncoder().encode(user.id),
    attestationType: "none",
    excludeCredentials: user.passkeys.map((p) => ({ id: p.id, transports: p.transports?.split(",") })),
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
  });
  await storeChallenge("register", options.challenge);
  return { ok: true, data: options };
}

export async function finishEnrollment(token: string, response: RegistrationResponseJSON): Promise<Result> {
  const enroll = await findEnrollToken(tokenSchema.parse(token));
  const user = await db.user.findFirst();
  const challenge = await consumeChallenge("register");
  if (!enroll || !user || !challenge) return { ok: false, error: "Session d'enrôlement expirée, recommence." };

  const { verified, registrationInfo } = await verifyRegistrationResponse({
    response,
    expectedChallenge: challenge,
    expectedOrigin: env().origin,
    expectedRPID: env().rpID,
    requireUserVerification: true,
  }).catch(() => ({ verified: false as const, registrationInfo: undefined }));
  if (!verified) {
    await audit("passkey.enroll.failed");
    return { ok: false, error: "La passkey n'a pas pu être vérifiée." };
  }

  const { credential } = registrationInfo;
  await db.$transaction([
    db.passkey.create({
      data: {
        id: credential.id,
        userId: user.id,
        publicKey: Buffer.from(credential.publicKey),
        counter: credential.counter,
        transports: credential.transports?.join(","),
      },
    }),
    db.authChallenge.delete({ where: { id: enroll.id } }),
  ]);
  await audit("passkey.enrolled");
  await createSession(user.id);
  return { ok: true, data: undefined };
}

// --- Connexion par passkey ---

export async function startLogin(): Promise<Result<Awaited<ReturnType<typeof generateAuthenticationOptions>>>> {
  if (await isLocked()) return { ok: false, error: LOCKED };
  const options = await generateAuthenticationOptions({ rpID: env().rpID, userVerification: "required" });
  await storeChallenge("login", options.challenge);
  return { ok: true, data: options };
}

export async function finishLogin(response: AuthenticationResponseJSON): Promise<Result> {
  if (await isLocked()) return { ok: false, error: LOCKED };
  const challenge = await consumeChallenge("login");
  const passkey = await db.passkey.findUnique({ where: { id: z.string().max(1024).parse(response.id) } });
  if (!challenge || !passkey) {
    await recordFailure("passkey inconnue ou défi expiré");
    return { ok: false, error: FAILED };
  }

  const result = await verifyAuthenticationResponse({
    response,
    expectedChallenge: challenge,
    expectedOrigin: env().origin,
    expectedRPID: env().rpID,
    credential: { id: passkey.id, publicKey: new Uint8Array(passkey.publicKey), counter: passkey.counter },
    requireUserVerification: true,
  }).catch(() => null);
  if (!result?.verified) {
    await recordFailure("signature passkey invalide");
    return { ok: false, error: FAILED };
  }

  await db.passkey.update({
    where: { id: passkey.id },
    data: { counter: result.authenticationInfo.newCounter, lastUsedAt: new Date() },
  });
  await clearFailures();
  await audit("login.passkey");
  await createSession(passkey.userId);
  return { ok: true, data: undefined };
}

// --- Secours : TOTP ou code de récupération ---

const fallbackSchema = z.object({ code: z.string().trim().min(6).max(64) });

export async function loginWithCode(input: { code: string }): Promise<Result> {
  if (await isLocked()) return { ok: false, error: LOCKED };
  const { code } = fallbackSchema.parse(input);
  const user = await db.user.findFirst();
  if (!user) return { ok: false, error: FAILED };

  if (/^\d{6}$/.test(code) && user.totpSecretEnc) {
    const step = checkTotp(decrypt(user.totpSecretEnc, env().key), code, user.totpLastStep);
    if (step !== null) {
      await db.user.update({ where: { id: user.id }, data: { totpLastStep: step } });
      await clearFailures();
      await audit("login.totp");
      await createSession(user.id);
      return { ok: true, data: undefined };
    }
  } else {
    const recovery = await db.recoveryCode.findUnique({ where: { hash: sha256(code.toUpperCase().replace(/[^A-Z0-9]/g, "")) } });
    if (recovery && !recovery.usedAt) {
      await db.recoveryCode.update({ where: { id: recovery.id }, data: { usedAt: new Date() } });
      await clearFailures();
      await audit("login.recovery-code");
      await createSession(user.id);
      return { ok: true, data: undefined };
    }
  }

  await recordFailure("code de secours invalide");
  return { ok: false, error: FAILED };
}

// --- Déconnexion ---

export async function logout() {
  await destroySession();
  await audit("logout");
  redirect("/login");
}

export async function logoutEverywhere() {
  await requireSession();
  await destroyAllSessions();
  await audit("logout.all");
  redirect("/login");
}
