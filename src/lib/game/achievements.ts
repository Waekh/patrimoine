import type { Cents } from "@/lib/finance/money";
import type { Portfolio } from "@/lib/portfolio/model";

// Succès débloqués uniquement par les données (jamais par une action demandée à l'utilisateur).
// Chaque succès porte la date où il a été atteint ; null = pas encore atteint.

export type Achievement = { id: string; title: string; detail: string; icon: "coin" | "flag" | "key" | "star" | "crown" | "chest"; unlockedAt: string | null };

const LOAN_MILESTONES = [0.1, 0.25, 0.5, 0.75, 1];
const INCOME_MILESTONES: Cents[] = [100_000, 500_000, 1_000_000, 2_500_000, 5_000_000, 10_000_000];

const eur = (c: Cents) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(c / 100) + " €";

export function achievements(p: Portfolio): Achievement[] {
  const out: Achievement[] = [];
  const visible = (date: string | null) => (date && date <= p.situationDate ? date : null);

  // Premier revenu de chaque actif.
  for (const a of p.assets.filter((x) => x.class === "scpi")) {
    const first = p.cashFlows.find((f) => f.assetId === a.id && f.kind === "distribution" && f.amount > 0);
    out.push({ id: `first-income:${a.id}`, title: `Premier loyer · ${a.name}`, detail: "La première distribution est tombée.", icon: "coin", unlockedAt: visible(first?.date ?? null) });
  }

  // Revenus cumulés : la date où chaque palier est franchi.
  const incomes = p.cashFlows.filter((f) => f.kind === "distribution" && f.amount > 0 && f.date <= p.situationDate);
  let cumul = 0;
  const reached = new Map<Cents, string>();
  for (const f of incomes) {
    cumul += f.amount;
    for (const m of INCOME_MILESTONES) if (cumul >= m && !reached.has(m)) reached.set(m, f.date);
  }
  for (const m of INCOME_MILESTONES) {
    out.push({ id: `income:${m}`, title: `Trésor de ${eur(m)}`, detail: `${eur(m)} de revenus cumulés.`, icon: "chest", unlockedAt: reached.get(m) ?? null });
  }

  for (const l of p.liabilities) {
    const firstAmort = l.schedule.find((x) => x.principal > 0);
    const hadDeferral = l.schedule.some((x) => x.total === 0);
    if (hadDeferral) {
      out.push({ id: `deferral:${l.id}`, title: "Différé vaincu", detail: "Les intérêts de la franchise sont remboursés : le capital commence à fondre.", icon: "key", unlockedAt: visible(firstAmort?.date ?? null) });
    }
    let repaid = 0;
    const crossed = new Map<number, string>();
    for (const line of l.schedule) {
      repaid += line.principal;
      for (const m of LOAN_MILESTONES) if (repaid / l.principal >= m && !crossed.has(m)) crossed.set(m, line.date);
    }
    for (const m of LOAN_MILESTONES) {
      const pct = Math.round(m * 100);
      out.push({
        id: `loan:${l.id}:${pct}`,
        title: pct === 100 ? "Prêt terrassé" : `Prêt remboursé à ${pct} %`,
        detail: pct === 100 ? "Dernière échéance payée. Les parts sont libres." : `${pct} % du capital emprunté est remboursé.`,
        icon: pct === 100 ? "crown" : "flag",
        unlockedAt: visible(crossed.get(m) ?? null),
      });
    }
  }

  // Premier mois où les revenus SCPI couvrent la mensualité.
  const months = new Map<string, { income: Cents; loan: Cents }>();
  for (const f of p.cashFlows) {
    if (f.date > p.situationDate || f.id.startsWith("pe:")) continue;
    const key = f.date.slice(0, 7);
    const m = months.get(key) ?? { income: 0, loan: 0 };
    if (f.kind === "distribution") m.income += f.amount;
    if (f.kind === "loan-payment") m.loan -= f.amount;
    months.set(key, m);
  }
  const covered = [...months].sort(([a], [b]) => a.localeCompare(b)).find(([, m]) => m.loan > 0 && m.income >= m.loan);
  out.push({ id: "self-financed-month", title: "Mois autofinancé", detail: "Un mois où les loyers ont couvert toute la mensualité.", icon: "star", unlockedAt: covered ? `${covered[0]}-01` : null });

  return out;
}

export type Level = { level: number; progress: number; nextAt: number };

/** Niveau = tranches de 5 % du capital remboursé ; la barre d'XP mesure l'avancée dans la tranche. */
export function loanLevel(repaidShare: number, step = 0.05): Level {
  const clamped = Math.min(Math.max(repaidShare, 0), 1);
  if (clamped >= 1) return { level: Math.round(1 / step) + 1, progress: 1, nextAt: 1 };
  const level = Math.floor(clamped / step + 1e-9);
  return { level: level + 1, progress: (clamped - level * step) / step, nextAt: (level + 1) * step };
}
