"use client";

import { useEffect, useState } from "react";
import type { Achievement } from "@/lib/game/achievements";
import { formatDate } from "./format";

const STORAGE_KEY = "atlas:seen-achievements:v1";

type Props = {
  items: Achievement[];
};

function PixelIcon({ icon, unlocked }: { icon: Achievement["icon"]; unlocked: boolean }) {
  const fill = unlocked ? "var(--accent)" : "var(--fg-subtle)";
  const accent = unlocked ? "#f2a600" : "var(--fg-subtle)";

  return (
    <svg viewBox="0 0 12 12" className="h-6 w-6 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      {icon === "coin" && (
        <>
          <rect x="3" y="1" width="6" height="10" fill={accent} />
          <rect x="1" y="3" width="10" height="6" fill={accent} />
          <rect x="5" y="3" width="2" height="6" fill="var(--bg)" opacity="0.6" />
        </>
      )}
      {icon === "chest" && (
        <>
          <rect x="1" y="3" width="10" height="8" fill={accent} />
          <rect x="1" y="5" width="10" height="2" fill="var(--bg)" opacity="0.45" />
          <rect x="5" y="5" width="2" height="3" fill="var(--fg)" />
        </>
      )}
      {icon === "key" && (
        <>
          <rect x="1" y="4" width="4" height="4" fill={fill} />
          <rect x="2" y="5" width="2" height="2" fill="var(--bg)" />
          <rect x="5" y="5" width="6" height="2" fill={fill} />
          <rect x="8" y="7" width="1" height="2" fill={fill} />
          <rect x="10" y="7" width="1" height="2" fill={fill} />
        </>
      )}
      {icon === "flag" && (
        <>
          <rect x="2" y="1" width="2" height="10" fill="var(--fg)" />
          <rect x="4" y="2" width="6" height="4" fill={fill} />
        </>
      )}
      {icon === "star" && (
        <>
          <rect x="5" y="1" width="2" height="10" fill={accent} />
          <rect x="1" y="5" width="10" height="2" fill={accent} />
          <rect x="3" y="3" width="6" height="6" fill={accent} />
        </>
      )}
      {icon === "crown" && (
        <>
          <rect x="1" y="8" width="10" height="3" fill={accent} />
          <rect x="1" y="4" width="2" height="4" fill={accent} />
          <rect x="5" y="2" width="2" height="6" fill={accent} />
          <rect x="9" y="4" width="2" height="4" fill={accent} />
          <rect x="3" y="6" width="6" height="2" fill={accent} />
        </>
      )}
    </svg>
  );
}

export function AchievementsGrid({ items }: Props) {
  const [newlyUnlocked, setNewlyUnlocked] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const seen = new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
      const unlockedIds = items.filter((a) => a.unlockedAt !== null).map((a) => a.id);
      const fresh = unlockedIds.filter((id) => !seen.has(id));
      if (fresh.length > 0) {
        const raf = requestAnimationFrame(() => setNewlyUnlocked(new Set(fresh)));
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...seen, ...fresh]));
        return () => cancelAnimationFrame(raf);
      }
    } catch {
      // localStorage indisponible
    }
  }, [items]);

  const unlockedCount = items.filter((a) => a.unlockedAt !== null).length;

  return (
    <section className="glass p-5" aria-label="Succès">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-pixel text-xs tracking-widest text-fg-muted uppercase">Succès</h2>
        <span className="amount text-xs text-fg-muted">
          {unlockedCount} / {items.length}
        </span>
      </div>

      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((a) => {
          const unlocked = a.unlockedAt !== null;
          const isNew = newlyUnlocked.has(a.id);
          return (
            <li
              key={a.id}
              className={`rounded-lg border p-3 transition-opacity ${
                unlocked
                  ? isNew
                    ? "pixel-unlock border-accent bg-accent/10"
                    : "border-border-strong bg-surface-strong/70"
                  : "border-border bg-surface-strong/30 opacity-45 grayscale"
              }`}
            >
              <div className="flex items-start gap-3">
                <PixelIcon icon={a.icon} unlocked={unlocked} />
                <div className="min-w-0 flex-1">
                  {isNew && (
                    <p className="font-pixel mb-1 text-[10px] tracking-wider text-accent uppercase">
                      SUCCÈS DÉBLOQUÉ
                    </p>
                  )}
                  <p className="text-sm font-medium text-fg">{a.title}</p>
                  <p className="mt-0.5 text-xs text-fg-muted">{a.detail}</p>
                  <p className="mt-1.5 text-[11px] text-fg-subtle">
                    {a.unlockedAt ? `Atteint le ${formatDate(a.unlockedAt)}` : "Verrouillé"}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
