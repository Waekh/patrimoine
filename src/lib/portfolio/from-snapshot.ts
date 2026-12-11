import type { Snapshot } from "@/lib/excel/snapshot";
import type { Asset, CashFlow, Portfolio, Valuation, ValuationSource } from "./model";

const SCI = "sci";
const LOAN = "loan";
const PE_NOMINAL_CENTS = 10_000; // parts de 100 € de nominal, comme dans l'onglet Data

const SOURCE_KEYWORDS: [string, ValuationSource][] = [
  ["secondaire", "secondary"],
  ["retrait", "withdrawal"],
  ["souscription", "subscription"],
];

/** Source citée en premier dans le libellé (« Prix de souscription… valeur de retrait plus basse » = souscription). */
export function valuationSource(label: string | null): ValuationSource {
  const s = (label ?? "").toLowerCase();
  const found = SOURCE_KEYWORDS.map(([word, source]) => [s.indexOf(word), source] as const).filter(([i]) => i >= 0);
  return found.length ? found.reduce((a, b) => (b[0] < a[0] ? b : a))[1] : "manual";
}

/** Traduit l'import Excel dans le modèle générique. Rien n'est inventé : une case vide reste absente. */
export function portfolioFromSnapshot(s: Snapshot, today: string): Portfolio {
  const situationDate = s.situationDate ?? today;
  const assets: Asset[] = [];
  const valuations: Valuation[] = [];
  const cashFlows: CashFlow[] = [];

  for (const p of s.scpis) {
    const id = `scpi:${p.key}`;
    assets.push({ id, entityId: SCI, class: "scpi", name: p.name, units: p.shares, acquisitionCost: p.loanAmount, details: { payout: p.payout } });
    if (p.shares !== null && p.currentPrice !== null) {
      valuations.push({ assetId: id, date: situationDate, value: Math.round(p.shares * p.currentPrice), unitPrice: p.currentPrice, source: valuationSource(p.priceSource), note: p.priceSource });
    }
  }

  for (const row of s.scpiLog) {
    const date = `${row.month}-01`;
    if (date > situationDate) continue;
    for (const [key, amount] of Object.entries(row.income)) {
      if (amount) cashFlows.push({ id: `dist:${key}:${row.month}`, entityId: SCI, assetId: `scpi:${key}`, liabilityId: null, date, amount, kind: "distribution" });
    }
    if (row.fees) cashFlows.push({ id: `fee:${row.month}`, entityId: SCI, assetId: null, liabilityId: null, date, amount: row.fees, kind: "fee" });
  }

  const { loan } = s;
  for (const line of loan.schedule) {
    if (line.date <= situationDate && line.total > 0) {
      cashFlows.push({ id: `loan:${line.n}`, entityId: SCI, assetId: null, liabilityId: LOAN, date: line.date, amount: -line.total, kind: "loan-payment" });
    }
  }

  const pe = s.privateEquity;
  if (pe.fund && pe.engagement) {
    const id = "pe:fund";
    const shares = pe.engagement / PE_NOMINAL_CENTS;
    const called = -pe.flows.filter((f) => f.kind === "call").reduce((a, f) => a + f.amount, 0);
    const fees = -pe.flows.filter((f) => f.kind === "fees").reduce((a, f) => a + f.amount, 0);
    assets.push({
      id,
      entityId: SCI,
      class: "private-equity",
      name: pe.fund,
      units: shares,
      acquisitionCost: called + fees,
      details: { engagement: pe.engagement, called, fees, shareClass: pe.shareClass },
    });
    const nav = pe.navs.find((n) => n.shareClass === pe.shareClass)?.navPerShareMicro ?? null;
    if (nav !== null && pe.navDate) {
      // Valeur = parts × (VL + appels faits depuis la date de VL), comme l'onglet Data.
      const calledPerShareNow = called / shares;
      const value = Math.round((shares * nav) / 10_000 + shares * (calledPerShareNow - (pe.calledPerShareAtNav ?? 0)));
      valuations.push({ assetId: id, date: pe.navDate, value, unitPrice: Math.round(nav / 10_000), source: "nav", note: `VL ${pe.shareClass} au ${pe.navDate}` });
    }
    for (const f of pe.flows) {
      cashFlows.push({
        id: `pe:${f.year}:${f.row}`,
        entityId: SCI,
        assetId: id,
        liabilityId: null,
        date: `${f.year}-12-31`,
        amount: f.amount,
        kind: f.kind === "distribution" ? "distribution" : f.kind === "fees" ? "fee" : "capital-call",
      });
    }
  }

  return {
    situationDate,
    entities: [{ id: SCI, name: "SCI", kind: "company", taxRegime: null }],
    assets,
    valuations,
    cashFlows: cashFlows.sort((a, b) => a.date.localeCompare(b.date)),
    liabilities: [{ id: LOAN, entityId: SCI, name: "Prêt SCPI", lender: loan.bank, principal: loan.principal, annualRate: loan.annualRatePpm, payment: loan.payment, schedule: loan.schedule }],
    collaterals: [], // nantissement à confirmer : saisi dans Atlas au lot 6
  };
}
