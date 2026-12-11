import type { Alert } from "@/lib/portfolio/metrics";

type Props = {
  items: Alert[];
};

export function AlertsList({ items }: Props) {
  if (items.length === 0) return null;

  return (
    <section className="glass p-5" aria-label="Alertes">
      <h2 className="font-pixel text-xs tracking-widest text-fg-muted uppercase">Alertes</h2>
      <ul className="mt-3 space-y-2">
        {items.map((alert) => {
          const isWarn = alert.tone === "warn";
          return (
            <li
              key={alert.id}
              className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-sm ${
                isWarn
                  ? "border-warn/30 bg-warn/10 text-fg"
                  : "border-border bg-surface-strong/60 text-fg-muted"
              }`}
            >
              <span
                className={`mt-1.5 inline-block h-2 w-2 shrink-0 ${
                  isWarn ? "bg-warn" : "bg-accent"
                }`}
                aria-hidden="true"
              />
              <span>{alert.text}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
