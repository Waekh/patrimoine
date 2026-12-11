import "server-only";
import { cookies } from "next/headers";

export const THEMES = ["dark", "light"] as const;
export const ACCENTS = ["cyan", "violet", "emerald"] as const;
export type Theme = (typeof THEMES)[number];
export type Accent = (typeof ACCENTS)[number];

// Lu côté serveur pour éviter le flash de thème sans script inline (CSP stricte).
export async function getPreferences(): Promise<{ theme: Theme; accent: Accent }> {
  const store = await cookies();
  const theme = store.get("atlas_theme")?.value;
  const accent = store.get("atlas_accent")?.value;
  return {
    theme: THEMES.includes(theme as Theme) ? (theme as Theme) : "dark",
    accent: ACCENTS.includes(accent as Accent) ? (accent as Accent) : "cyan",
  };
}
