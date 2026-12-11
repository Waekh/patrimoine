// CLI d'administration locale. Seul quelqu'un qui a accès à ce PC peut créer le compte ou ajouter une passkey.
//   npm run atlas:setup   crée le compte unique (refuse s'il existe déjà)
//   npm run atlas:enroll  émet un nouveau lien pour ajouter une passkey
import { config } from "dotenv";
config({ path: ".env.local" });

import { randomBytes } from "node:crypto";
import { generateSecret, generateURI } from "otplib";
import QRCode from "qrcode";

async function main() {
  const { db } = await import("@/lib/db");
  const { env } = await import("@/lib/env");
  const { encrypt, randomToken, sha256 } = await import("@/lib/security/crypto");

  async function issueEnrollLink() {
    const token = randomToken();
    await db.authChallenge.create({
      data: { id: sha256(token), kind: "enroll", challenge: "", expiresAt: new Date(Date.now() + 15 * 60 * 1000) },
    });
    await db.auditLog.create({ data: { action: "enroll.link-issued" } });
    console.log(`\nOuvre ce lien dans les 15 minutes pour enregistrer ta passkey :\n  ${env().origin}/enroll?token=${token}\n`);
  }

  const command = process.argv[2];
  const existing = await db.user.findFirst();

  if (command === "setup") {
    if (existing) {
      console.error("Le compte existe déjà : la création est désactivée. Utilise `npm run atlas:enroll` pour ajouter une passkey.");
      process.exit(1);
    }
    const secret = generateSecret();
    const codes = Array.from({ length: 10 }, () => {
      const raw = randomBytes(8).toString("hex").toUpperCase(); // 64 bits
      return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12)}`;
    });
    await db.user.create({
      data: {
        totpSecretEnc: encrypt(secret, env().key),
        recoveryCodes: { create: codes.map((c) => ({ hash: sha256(c.replace(/-/g, "")) })) },
      },
    });
    await db.auditLog.create({ data: { action: "account.created" } });

    const uri = generateURI({ issuer: "Atlas", label: "atlas", secret });
    console.log("\n1) Scanne ce QR code avec ton application d'authentification (secours TOTP) :\n");
    console.log(await QRCode.toString(uri, { type: "terminal", small: true }));
    console.log(`   Clé manuelle : ${secret}\n`);
    console.log("2) Codes de récupération (usage unique). Note-les hors de ce PC, ils ne seront plus affichés :\n");
    codes.forEach((c) => console.log(`   ${c}`));
    await issueEnrollLink();
  } else if (command === "enroll") {
    if (!existing) {
      console.error("Aucun compte. Lance d'abord `npm run atlas:setup`.");
      process.exit(1);
    }
    await issueEnrollLink();
  } else {
    console.error("Commandes : setup | enroll");
    process.exit(1);
  }
  await db.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
