"use server";

import { cookies } from "next/headers";
import { ACCENTS, THEMES, type Accent, type Theme } from "@/lib/preferences";
import { requireSession } from "@/lib/security/session";

const YEAR = 60 * 60 * 24 * 365;

export async function setPreference(input: { theme?: Theme; accent?: Accent }) {
  await requireSession();
  const store = await cookies();
  const opts = { httpOnly: true, secure: true, sameSite: "strict" as const, path: "/", maxAge: YEAR };
  if (input.theme && THEMES.includes(input.theme)) store.set("atlas_theme", input.theme, opts);
  if (input.accent && ACCENTS.includes(input.accent)) store.set("atlas_accent", input.accent, opts);
}
