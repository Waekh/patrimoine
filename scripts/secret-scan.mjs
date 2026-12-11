// Bloque un commit qui contiendrait des secrets ou des données patrimoniales.
// Liste noire personnelle (SIREN, références de prêt, IBAN…) : une chaîne par ligne dans
// .secrets-denylist.local, fichier ignoré par git.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const FORBIDDEN_FILES = [/(^|\/)\.env(?!\.example$)/, /\.(db|sqlite3?|xlsx|xls|pem|key)$/i, /seed\.local\.json$/, /\.local\.json$/, /^backups\//, /^data\//];

const PATTERNS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "clé privée"],
  [/ATLAS_ENCRYPTION_KEY\s*=\s*["']?[A-Za-z0-9+/]{20,}/, "clé de chiffrement Atlas"],
  [/\bFR\d{2}(?:\s?[A-Z0-9]{4}){5}\s?[A-Z0-9]{3}\b/, "IBAN français"],
  [/\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{16,}/, "clé d'API"],
  [/\bAKIA[0-9A-Z]{16}\b/, "clé AWS"],
  [/\bgh[pousr]_[A-Za-z0-9]{36,}\b/, "jeton GitHub"],
];

export function scan(files, denylist = []) {
  const findings = [];
  for (const { path, content } of files) {
    if (FORBIDDEN_FILES.some((re) => re.test(path))) findings.push(`${path} : fichier interdit dans le dépôt`);
    if (content === null) continue;
    for (const [re, label] of PATTERNS) if (re.test(content)) findings.push(`${path} : ${label}`);
    for (const term of denylist) if (content.includes(term)) findings.push(`${path} : terme de la liste noire personnelle`);
  }
  return findings;
}

function main() {
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const paths = git("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z").split("\0").filter(Boolean);
  const files = paths.map((path) => {
    let content = null;
    try {
      const blob = execFileSync("git", ["show", `:${path}`], { maxBuffer: 64 * 1024 * 1024 });
      content = blob.includes(0) ? null : blob.toString("utf8"); // binaire : seul le nom est vérifié
    } catch {}
    return { path, content };
  });
  const denylist = existsSync(".secrets-denylist.local")
    ? readFileSync(".secrets-denylist.local", "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
    : [];
  const findings = scan(files, denylist);
  if (findings.length) {
    console.error("\n✋ Commit bloqué : contenu sensible détecté\n");
    findings.forEach((f) => console.error(`  - ${f}`));
    console.error("\nRetire ces éléments de l'index (git restore --staged <fichier>).\n");
    process.exit(1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
