import { z } from "zod";
import { parseKey } from "@/lib/security/crypto";

const schema = z.object({
  DATABASE_URL: z.string().startsWith("file:"),
  ATLAS_ENCRYPTION_KEY: z.string().min(1),
  ATLAS_ORIGIN: z.url(),
  ATLAS_EXCEL_PATH: z.string().optional(),
});

let cached: { databaseUrl: string; key: Buffer; origin: string; rpID: string; excelPath: string | null } | undefined;

export function env() {
  if (cached) return cached;
  const parsed = schema.parse(process.env);
  const origin = new URL(parsed.ATLAS_ORIGIN);
  cached = {
    databaseUrl: parsed.DATABASE_URL,
    key: parseKey(parsed.ATLAS_ENCRYPTION_KEY),
    origin: origin.origin,
    rpID: origin.hostname,
    excelPath: parsed.ATLAS_EXCEL_PATH?.trim() || null,
  };
  return cached;
}
