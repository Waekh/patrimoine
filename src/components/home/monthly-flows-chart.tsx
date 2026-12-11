"use client";

import { useState } from "react";
import type { MonthFlow } from "@/lib/portfolio/metrics";
import { formatEur, formatMonthLong, formatMonthShort } from "./format";

type Props = {
  flows: MonthFlow[];
  selfFinancingRatio: number | null;
};

export function MonthlyFlowsChart({ flows, selfFinancingRatio }: Props) {
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const maxAbs = Math.max(
    ...flows.flatMap((f) => [f.income, Math.abs(f.loan)]),
    1,
  );
  const hovered = flows.find((f) => f.month === hoveredMonth) ?? null;

  return (
    <section className="glass p-5" aria-label="Flux mensuels sur 12 mois">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-pixel text-xs tracking-widest text-fg-muted uppercase">Flux sur 12 mois</h2>
          <p className="mt-1 text-xs text-fg-subtle">Revenus SCPI et mensualités du prêt, sur le même axe</p>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span className="flex items-center gap-1.5 text-fg-muted">
            <span className="inline-block h-2.5 w-2.5 bg-gain" aria-hidden="true" /> Revenus
          </span>
          <span className="flex items-center gap-1.5 text-fg-muted">
            <span className="inline-block h-2.5 w-2.5 bg-loss" aria-hidden="true" /> Mensualités
          </span>
          {selfFinancingRatio !== null && (
            <span className="rounded border border-border-strong bg-surface-strong px-2 py-0.5 text-fg">
              Autofinancement : <span className="amount font-medium">{Math.round(selfFinancingRatio * 100)} %</span>
            </span>
          )}
        </div>
      </div>

      {/* Bulle au survol */}
      <div className="mt-3 min-h-7 text-xs">
        {hovered ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-border bg-surface-strong/80 px-3 py-1.5">
            <span className="font-medium capitalize text-fg">{formatMonthLong(hovered.month)}</span>
            <span className="text-gain">
              Revenus : <span className="amount">{formatEur(hovered.income, true)}</span>
            </span>
            <span className="text-loss">
              Mensualité : <span className="amount">{formatEur(hovered.loan, true)}</span>
            </span>
            {hovered.fees !== 0 && (
              <span className="text-fg-muted">
                Frais : <span className="amount">{formatEur(hovered.fees, true)}</span>
              </span>
            )}
            <span className="text-fg">
              Net : <span className="amount font-medium">{formatEur(hovered.net, true)}</span>
            </span>
          </div>
        ) : (
          <p className="py-1.5 text-fg-subtle">Survole un mois pour le détail exact.</p>
        )}
      </div>

      {/* Graphique barres sur un seul axe */}
      <div className="mt-3 grid grid-cols-12 items-end gap-1.5 border-b border-border-strong pt-2 pb-1" style={{ height: 148 }}>
        {flows.map((f) => {
          const incomePct = Math.round((f.income / maxAbs) * 100);
          const loanPct = Math.round((Math.abs(f.loan) / maxAbs) * 100);
          const active = hoveredMonth === f.month;
          return (
            <button
              key={f.month}
              type="button"
              onMouseEnter={() => setHoveredMonth(f.month)}
              onMouseLeave={() => setHoveredMonth((prev) => (prev === f.month ? null : prev))}
              onFocus={() => setHoveredMonth(f.month)}
              onBlur={() => setHoveredMonth((prev) => (prev === f.month ? null : prev))}
              aria-label={`${formatMonthLong(f.month)} : revenus ${formatEur(f.income, true)}, mensualité ${formatEur(f.loan, true)}`}
              className={`group flex h-full items-end justify-center gap-0.5 rounded-t px-0.5 transition-colors ${
                active ? "bg-surface-strong" : "hover:bg-surface-strong/60"
              }`}
            >
              <span
                className="w-2.5 bg-gain sm:w-3"
                style={{ height: `${f.income > 0 ? Math.max(incomePct, 3) : 0}%` }}
              />
              <span
                className="w-2.5 bg-loss sm:w-3"
                style={{ height: `${f.loan < 0 ? Math.max(loanPct, 3) : 0}%` }}
              />
            </button>
          );
        })}
      </div>

      {/* Étiquettes des mois */}
      <div className="mt-1.5 grid grid-cols-12 gap-1.5 text-center text-[10px] text-fg-subtle">
        {flows.map((f) => (
          <span key={f.month} className="truncate">
            {formatMonthShort(f.month)}
          </span>
        ))}
      </div>

      {/* Tableau dépliable */}
      <details className="mt-4">
        <summary className="cursor-pointer text-xs text-fg-muted hover:text-fg">
          Afficher le tableau mensuel
        </summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-fg-subtle">
                <th className="py-1.5 pr-3 font-medium">Mois</th>
                <th className="px-3 py-1.5 text-right font-medium">Revenus</th>
                <th className="px-3 py-1.5 text-right font-medium">Mensualité</th>
                <th className="px-3 py-1.5 text-right font-medium">Frais</th>
                <th className="py-1.5 pl-3 text-right font-medium">Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {flows.map((f) => (
                <tr key={f.month}>
                  <td className="py-1.5 pr-3 capitalize text-fg">{formatMonthLong(f.month)}</td>
                  <td className="amount px-3 py-1.5 text-right text-gain">{formatEur(f.income, true)}</td>
                  <td className="amount px-3 py-1.5 text-right text-loss">{formatEur(f.loan, true)}</td>
                  <td className="amount px-3 py-1.5 text-right text-fg-muted">{formatEur(f.fees, true)}</td>
                  <td className="amount py-1.5 pl-3 text-right font-medium text-fg">{formatEur(f.net, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
