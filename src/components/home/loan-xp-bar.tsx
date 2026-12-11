import type { Cents } from "@/lib/finance/money";
import type { Level } from "@/lib/game/achievements";
import { formatDate, formatEur } from "./format";

type Props = {
  loanName: string;
  level: Level;
  repaidShare: number;
  principalRepaid: Cents;
  principal: Cents;
  remaining: Cents;
  lastDueDate: string | null;
};

const SEGMENTS = 10;

export function LoanXpBar({ loanName, level, repaidShare, principalRepaid, principal, remaining, lastDueDate }: Props) {
  const filled = Math.round(level.progress * SEGMENTS);
  const pct = (repaidShare * 100).toFixed(1).replace(".", ",");
  const nextPct = Math.round(level.nextAt * 100);

  return (
    <section className="glass p-5" aria-label="Progression du prêt">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="font-pixel rounded bg-accent px-2 py-0.5 text-xs text-accent-fg">
            NIV. {level.level}
          </span>
          <h2 className="text-sm font-medium text-fg">{loanName}</h2>
        </div>
        <p className="text-xs text-fg-muted">
          <span className="amount font-medium text-fg">{pct} %</span> remboursé
          {repaidShare < 1 && <> · prochain palier à {nextPct} %</>}
        </p>
      </div>

      <div
        className="mt-3 grid grid-cols-10 gap-1"
        role="progressbar"
        aria-valuenow={Math.round(level.progress * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Avancée dans le niveau ${level.level}`}
      >
        {Array.from({ length: SEGMENTS }, (_, i) => {
          const active = i < filled;
          return (
            <div
              key={i}
              className={`h-3.5 border transition-colors ${
                active
                  ? "border-accent bg-accent"
                  : "border-border-strong bg-surface-strong"
              }`}
            />
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-xs text-fg-muted">
        <span>
          Capital amorti : <span className="amount text-fg">{formatEur(principalRepaid)}</span> /{" "}
          <span className="amount">{formatEur(principal)}</span>
        </span>
        <span>
          Restant dû : <span className="amount text-fg">{formatEur(remaining)}</span>
          {lastDueDate && <> · fin le {formatDate(lastDueDate)}</>}
        </span>
      </div>
    </section>
  );
}
