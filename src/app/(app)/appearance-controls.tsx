"use client";

import { useTransition } from "react";
import type { Accent, Theme } from "@/lib/preferences";
import { setPreference } from "./preferences-actions";

const ACCENT_LABELS: Record<Accent, string> = { cyan: "Cyan électrique", violet: "Violet profond", emerald: "Vert émeraude" };
const SWATCH: Record<Accent, string> = {
  cyan: "oklch(0.8 0.13 210)",
  violet: "oklch(0.72 0.17 295)",
  emerald: "oklch(0.78 0.15 160)",
};

export function AppearanceControls({ theme, accent }: { theme: Theme; accent: Accent }) {
  const [, startTransition] = useTransition();
  const apply = (input: { theme?: Theme; accent?: Accent }) => {
    // Effet immédiat, puis persistance côté serveur.
    if (input.theme) document.documentElement.setAttribute("data-theme", input.theme);
    if (input.accent) document.documentElement.setAttribute("data-accent", input.accent);
    startTransition(() => setPreference(input));
  };

  return (
    <div className="flex items-center gap-3">
      <fieldset className="flex items-center gap-1.5" aria-label="Couleur d'accent">
        {(Object.keys(ACCENT_LABELS) as Accent[]).map((a) => (
          <button
            key={a}
            type="button"
            title={ACCENT_LABELS[a]}
            aria-label={ACCENT_LABELS[a]}
            aria-pressed={a === accent}
            onClick={() => apply({ accent: a })}
            style={{ background: SWATCH[a] }}
            className="size-4 rounded-full ring-offset-2 ring-offset-bg transition-transform hover:scale-110 aria-pressed:ring-2 aria-pressed:ring-fg-muted"
          />
        ))}
      </fieldset>
      <button
        type="button"
        onClick={() => apply({ theme: theme === "dark" ? "light" : "dark" })}
        className="rounded-lg px-2.5 py-1.5 text-xs text-fg-muted hover:bg-surface-strong hover:text-fg"
      >
        {theme === "dark" ? "Thème clair" : "Thème sombre"}
      </button>
    </div>
  );
}
