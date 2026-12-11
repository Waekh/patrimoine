"use client";

import { useEffect, useState } from "react";
import type { Cents } from "@/lib/finance/money";
import { formatEur } from "./format";

type Props = {
  value: Cents;
  label?: string;
};

export function ArcadeScore({ value, label = "Patrimoine net" }: Props) {
  const [displayed, setDisplayed] = useState<Cents>(0);

  useEffect(() => {
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || value === 0) {
      const id = requestAnimationFrame(() => setDisplayed(value));
      return () => cancelAnimationFrame(id);
    }

    const duration = 900;
    const steps = 18;
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const raw = Math.min(elapsed / duration, 1);
      // Effet arcade cranté + décélération
      const eased = 1 - (1 - raw) ** 3;
      const quantized = raw >= 1 ? 1 : Math.floor(eased * steps) / steps;
      setDisplayed(Math.round(value * quantized));
      if (raw < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <div>
      <p className="font-pixel text-xs tracking-widest text-fg-muted uppercase">{label}</p>
      <p
        className="amount font-pixel mt-2 text-4xl tracking-tight text-fg sm:text-6xl"
        aria-label={`${label} : ${formatEur(value)}`}
      >
        {formatEur(displayed)}
      </p>
    </div>
  );
}
