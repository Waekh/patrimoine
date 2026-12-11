import { positionAt, type LoanLine } from "@/lib/finance/loan";
import type { Cents } from "@/lib/finance/money";
import type { AssetClass, Portfolio } from "./model";

export const CLASS_LABELS: Record<AssetClass, string> = {
  scpi: "SCPI",
  "private-equity": "Private equity",
  cash: "Liquidités",
  "real-estate": "Immobilier",
  other: "Autre",
};

/** Dernière valorisation connue de chaque actif, à la date de situation au plus tard. */
export function latestValues(p: Portfolio): Map<string, Cents> {
  const byAsset = new Map<string, { date: string; value: Cents }>();
  for (const v of p.valuations) {
    if (v.date > p.situationDate) continue;
    const prev = byAsset.get(v.assetId);
    if (!prev || v.date >= prev.date) byAsset.set(v.assetId, { date: v.date, value: v.value });
  }
  return new Map([...byAsset].map(([id, v]) => [id, v.value]));
}

export type NetWorth = { assets: Cents; liabilities: Cents; net: Cents };

export function netWorth(p: Portfolio): NetWorth {
  const assets = [...latestValues(p).values()].reduce((a, b) => a + b, 0);
  const liabilities = p.liabilities.reduce((a, l) => a + positionAt(l.schedule, l.principal, p.situationDate).remaining, 0);
  return { assets, liabilities, net: assets - liabilities };
}

export type Allocation = { key: string; label: string; value: Cents; share: number };

export function allocationByClass(p: Portfolio): Allocation[] {
  const values = latestValues(p);
  const totals = new Map<AssetClass, Cents>();
  for (const a of p.assets) totals.set(a.class, (totals.get(a.class) ?? 0) + (values.get(a.id) ?? 0));
  const total = [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals]
    .filter(([, v]) => v > 0)
    .map(([key, value]) => ({ key, label: CLASS_LABELS[key], value, share: total ? value / total : 0 }))
    .sort((a, b) => b.value - a.value);
}

export function allocationByAsset(p: Portfolio): Allocation[] {
  const values = latestValues(p);
  const total = [...values.values()].reduce((a, b) => a + b, 0);
  return p.assets
    .map((a) => ({ key: a.id, label: a.name, value: values.get(a.id) ?? 0, share: total ? (values.get(a.id) ?? 0) / total : 0 }))
    .filter((a) => a.value > 0)
    .sort((a, b) => b.value - a.value);
}

export type MonthFlow = { month: string; income: Cents; loan: Cents; fees: Cents; net: Cents };

/** Flux de la SCI mois par mois sur les `count` derniers mois (situation incluse). Le PE, annuel, est exclu. */
export function monthlyFlows(p: Portfolio, count = 12): MonthFlow[] {
  const [y, m] = p.situationDate.split("-").map(Number);
  const months = Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (count - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
  return months.map((month) => {
    const flows = p.cashFlows.filter((f) => f.date.startsWith(month) && !f.id.startsWith("pe:"));
    const pick = (kind: string) => flows.filter((f) => f.kind === kind).reduce((a, f) => a + f.amount, 0);
    const income = pick("distribution");
    const loan = pick("loan-payment");
    const fees = pick("fee");
    return { month, income, loan, fees, net: income + loan + fees };
  });
}

/** Part des mensualités couverte par les revenus sur la période (1 = autofinancé). */
export function selfFinancing(flows: MonthFlow[]): number | null {
  const income = flows.reduce((a, f) => a + f.income, 0);
  const out = -flows.reduce((a, f) => a + f.loan, 0);
  return out > 0 ? income / out : null;
}

export type Alert = { id: string; tone: "info" | "warn"; text: string };

export function alerts(p: Portfolio, opts: { coverageThreshold?: number } = {}): Alert[] {
  const out: Alert[] = [];
  for (const e of p.entities) {
    if (e.kind === "company" && e.taxRegime === null) out.push({ id: `tax:${e.id}`, tone: "warn", text: `${e.name} : régime fiscal (IR ou IS) à confirmer.` });
  }
  for (const l of p.liabilities) {
    const pledged = p.collaterals.filter((c) => c.liabilityId === l.id);
    const pos = positionAt(l.schedule, l.principal, p.situationDate);
    if (pledged.length === 0) {
      out.push({ id: `collateral:${l.id}`, tone: "info", text: `${l.name} : actifs nantis non renseignés, ratio de couverture inconnu.` });
    } else {
      const values = latestValues(p);
      const value = pledged.reduce((a, c) => a + (values.get(c.assetId) ?? 0), 0);
      const ratio = pos.remaining > 0 ? value / pos.remaining : null;
      if (ratio !== null && ratio < (opts.coverageThreshold ?? 1)) {
        out.push({ id: `coverage:${l.id}`, tone: "warn", text: `${l.name} : couverture des garanties à ${Math.round(ratio * 100)} %, sous le seuil.` });
      }
    }
    if (pos.nextLine) out.push({ id: `next:${l.id}`, tone: "info", text: nextLineText(l.name, pos.nextLine) });
  }
  for (const a of p.assets) {
    if (!p.valuations.some((v) => v.assetId === a.id)) out.push({ id: `value:${a.id}`, tone: "warn", text: `${a.name} : aucune valorisation connue.` });
  }
  return out;
}

const dayFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
function nextLineText(name: string, line: LoanLine) {
  return `${name} : prochaine échéance le ${dayFmt.format(new Date(line.date))}, ${eur.format(line.total / 100)}.`;
}
