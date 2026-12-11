import type { Cents } from "@/lib/finance/money";
import { categoryColorVar, formatEur } from "./format";

export type AllocationItem = {
  key: string;
  label: string;
  value: Cents;
  share: number;
  colorIndex: number;
};

type Props = {
  items: AllocationItem[];
};

export function AllocationBar({ items }: Props) {
  if (items.length === 0) return null;

  return (
    <section className="glass p-5" aria-label="Répartition par actif">
      <h2 className="font-pixel text-xs tracking-widest text-fg-muted uppercase">Répartition par actif</h2>

      {/* Barre segmentée */}
      <div className="mt-4 flex h-5 w-full gap-0.5 overflow-hidden bg-surface-strong p-0.5" role="list">
        {items.map((item) => (
          <div
            key={item.key}
            role="listitem"
            title={`${item.label} : ${(item.share * 100).toFixed(1)} % (${formatEur(item.value)})`}
            style={{
              width: `${Math.max(item.share * 100, 1)}%`,
              backgroundColor: categoryColorVar(item.colorIndex),
            }}
            className="h-full"
          />
        ))}
      </div>

      {/* Légende et étiquettes toujours visibles */}
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <li
            key={item.key}
            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-strong/60 px-3 py-2 text-xs"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="inline-block h-3 w-3 shrink-0"
                style={{ backgroundColor: categoryColorVar(item.colorIndex) }}
                aria-hidden="true"
              />
              <span className="truncate font-medium text-fg">{item.label}</span>
            </span>
            <span className="flex shrink-0 items-baseline gap-2">
              <span className="amount text-fg">{formatEur(item.value)}</span>
              <span className="amount text-fg-muted">{(item.share * 100).toFixed(1).replace(".", ",")} %</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
