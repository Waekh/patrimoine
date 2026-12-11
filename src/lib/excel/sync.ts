import "server-only";
import { readFile, stat } from "node:fs/promises";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { audit } from "@/lib/security/audit";
import { decrypt, encrypt, sha256 } from "@/lib/security/crypto";
import { diffSnapshots, type Change } from "./diff";
import { readWorkbook, WorkbookStructureError } from "./read";
import { snapshotSchema, type Snapshot } from "./snapshot";

const KEEP_IMPORTS = 20;

export type FileStatus =
  | { state: "not-configured" }
  | { state: "missing"; path: string }
  | { state: "error"; path: string; problems: string[] }
  | { state: "up-to-date"; path: string; importedAt: Date }
  | { state: "changed"; path: string; hash: string; mtime: Date; changes: Change[]; firstImport: boolean };

async function loadFile(path: string) {
  const [buffer, info] = await Promise.all([readFile(path), stat(path)]);
  return { buffer, hash: sha256(buffer.toString("base64")), mtime: info.mtime };
}

const latest = () => db.excelImport.findFirst({ orderBy: { importedAt: "desc" } });

export async function currentSnapshot(): Promise<{ snapshot: Snapshot; importedAt: Date } | null> {
  const row = await latest();
  if (!row) return null;
  return { snapshot: snapshotSchema.parse(JSON.parse(decrypt(row.payloadEnc, env().key))), importedAt: row.importedAt };
}

/** Compare le fichier sur disque au dernier import validé, sans rien écrire. */
export async function inspectExcel(): Promise<FileStatus> {
  const path = env().excelPath;
  if (!path) return { state: "not-configured" };
  let file;
  try {
    file = await loadFile(path);
  } catch {
    return { state: "missing", path };
  }
  const previous = await latest();
  if (previous?.fileHash === file.hash) return { state: "up-to-date", path, importedAt: previous.importedAt };
  try {
    const snapshot = await readWorkbook(file.buffer);
    const before = previous ? (await currentSnapshot())!.snapshot : null;
    return { state: "changed", path, hash: file.hash, mtime: file.mtime, changes: diffSnapshots(before, snapshot), firstImport: !previous };
  } catch (e) {
    return { state: "error", path, problems: e instanceof WorkbookStructureError ? e.problems : [e instanceof Error ? e.message : String(e)] };
  }
}

/**
 * Valide l'import que l'utilisateur a prévisualisé. Si le fichier a encore changé entre-temps,
 * on refuse : il faut revoir l'aperçu plutôt qu'importer une version jamais montrée.
 */
export async function acceptExcel(expectedHash: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const path = env().excelPath;
  if (!path) return { ok: false, error: "Chemin du classeur non configuré." };
  const file = await loadFile(path);
  if (file.hash !== expectedHash) return { ok: false, error: "Le fichier a changé depuis l'aperçu. Recharge la page pour voir les nouvelles modifications." };
  const snapshot = await readWorkbook(file.buffer);
  const previous = await currentSnapshot();
  const changes = diffSnapshots(previous?.snapshot ?? null, snapshot).length;

  await db.excelImport.create({ data: { fileHash: file.hash, fileMtime: file.mtime, changes, payloadEnc: encrypt(JSON.stringify(snapshot), env().key) } });
  const old = await db.excelImport.findMany({ orderBy: { importedAt: "desc" }, skip: KEEP_IMPORTS, select: { id: true } });
  if (old.length) await db.excelImport.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
  await audit("excel.import", `${changes} modification(s)`);
  return { ok: true };
}
