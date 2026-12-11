import { describe, expect, it } from "vitest";
import { scan } from "../scripts/secret-scan.mjs";

const file = (path: string, content: string | null = "") => ({ path, content });

describe("contrôle anti-fuite pré-commit", () => {
  it("laisse passer du code ordinaire et le modèle d'env", () => {
    expect(scan([file("src/app/page.tsx", "export default 1"), file(".env.example", 'ATLAS_ENCRYPTION_KEY=""')])).toEqual([]);
  });
  it("bloque les fichiers privés", () => {
    for (const p of [".env.local", "data/atlas.db", "seed.local.json", "Suivi.xlsx", "backups/x.enc"]) {
      expect(scan([file(p, null)])).toHaveLength(1);
    }
  });
  it("détecte une clé de chiffrement, un IBAN et une clé privée", () => {
    // Chaînes assemblées à l'exécution, sinon le hook bloquerait ce fichier de test lui-même.
    const j = (...parts: string[]) => parts.join("");
    expect(scan([file("a.ts", j("ATLAS_ENCRYPTION", "_KEY=", "abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG="))])).toHaveLength(1);
    expect(scan([file("a.md", j("FR", "76 3000 6000 0112 3456 7890 189"))])).toHaveLength(1);
    expect(scan([file("a.pem.txt", j("-----BEGIN RSA ", "PRIVATE", " KEY-----"))])).toHaveLength(1);
  });
  it("applique la liste noire personnelle", () => {
    expect(scan([file("notes.md", "référence 0000TEST0000")], ["0000TEST0000"])).toHaveLength(1);
  });
});
