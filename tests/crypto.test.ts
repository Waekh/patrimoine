import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decrypt, encrypt, parseKey, sha256 } from "@/lib/security/crypto";

const key = randomBytes(32);

describe("chiffrement AES-256-GCM", () => {
  it("restitue le texte d'origine", () => {
    expect(decrypt(encrypt("secret €", key), key)).toBe("secret €");
  });
  it("produit un chiffré différent à chaque appel (IV aléatoire)", () => {
    expect(encrypt("x", key)).not.toBe(encrypt("x", key));
  });
  it("refuse une donnée altérée", () => {
    const [v, iv, tag, data] = encrypt("montant", key).split(".");
    const tampered = Buffer.from(data, "base64url");
    tampered[0] ^= 1;
    expect(() => decrypt([v, iv, tag, tampered.toString("base64url")].join("."), key)).toThrow();
  });
  it("refuse une mauvaise clé", () => {
    expect(() => decrypt(encrypt("x", key), randomBytes(32))).toThrow();
  });
  it("exige une clé de 32 octets", () => {
    expect(() => parseKey(randomBytes(16).toString("base64"))).toThrow();
    expect(() => parseKey(undefined)).toThrow();
  });
  it("hache de façon stable", () => {
    expect(sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});
