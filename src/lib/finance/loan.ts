import { roundDiv, type Cents, type RatePpm } from "./money";

export type LoanLine = {
  n: number;
  date: string; // AAAA-MM-JJ
  principal: Cents; // amortissement
  interest: Cents; // intérêts normaux payés
  deferredInterest: Cents; // > 0 : capitalisés (franchise) ; payés ensuite en remboursement du différé
  insurance: Cents;
  total: Cents; // montant débité
  remaining: Cents; // capital restant dû, différé inclus (convention du tableau bancaire)
};

export type LoanTerms = {
  principal: Cents;
  annualRate: RatePpm;
  months: number; // nombre total d'échéances, franchise incluse
  deferralMonths: number; // franchise totale : intérêts capitalisés, rien n'est débité
  firstDueDate: string; // AAAA-MM-JJ
  disbursementDate?: string; // pour proratiser les intérêts de la première période
  insurance?: Cents; // mensuelle
};

const DAY_MS = 86_400_000;

export function addMonths(isoDate: string, count: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + count, 1));
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(d, lastDay));
  return date.toISOString().slice(0, 10);
}

const monthlyInterest = (balance: Cents, rate: RatePpm) => roundDiv(balance * rate, 12 * 1_000_000);

/** Échéance constante d'un prêt amortissable classique. */
export function annuity(principal: Cents, annualRate: RatePpm, months: number): Cents {
  if (months <= 0) throw new Error("Durée invalide");
  if (annualRate === 0) return Math.ceil(principal / months);
  const r = annualRate / 1_000_000 / 12;
  return Math.round((principal * r) / (1 - (1 + r) ** -months));
}

/**
 * Construit le tableau avec la logique observée chez Arkéa : pendant la franchise, les intérêts sont
 * capitalisés en différé ; ensuite l'échéance constante paie d'abord les intérêts sur le capital, puis
 * rembourse le différé, puis amortit le capital. L'échéance est la plus petite qui solde le prêt à temps.
 */
export function buildSchedule(terms: LoanTerms, payment?: Cents): LoanLine[] {
  const pay = payment ?? solvePayment(terms);
  return simulate(terms, pay).lines;
}

function simulate(terms: LoanTerms, pay: Cents) {
  const { principal, annualRate, months, deferralMonths, firstDueDate, disbursementDate, insurance = 0 } = terms;
  const lines: LoanLine[] = [];
  let capital = principal;
  let deferred = 0;

  for (let n = 1; n <= months; n++) {
    const date = addMonths(firstDueDate, n - 1);
    let interest = monthlyInterest(capital, annualRate);
    if (n === 1 && disbursementDate) {
      const days = Math.round((Date.parse(firstDueDate) - Date.parse(disbursementDate)) / DAY_MS);
      interest = roundDiv(capital * annualRate * days, 365 * 1_000_000);
    }

    if (n <= deferralMonths) {
      deferred += interest;
      lines.push({ n, date, principal: 0, interest: 0, deferredInterest: interest, insurance: 0, total: 0, remaining: capital + deferred });
      continue;
    }

    let available = pay - interest;
    const deferredPaid = Math.min(deferred, Math.max(available, 0));
    deferred -= deferredPaid;
    available -= deferredPaid;
    let amort = Math.min(capital, Math.max(available, 0));
    if (n === months) amort = capital; // dernière échéance : solde exact
    capital -= amort;
    const total = interest + deferredPaid + amort + insurance;
    lines.push({ n, date, principal: amort, interest, deferredInterest: deferredPaid, insurance, total, remaining: capital + deferred });
    if (capital === 0 && deferred === 0) break;
  }
  return { lines, leftover: capital + deferred };
}

/** Plus petite échéance (au centime) qui rembourse tout sans dépasser l'échéance constante à la fin. */
export function solvePayment(terms: LoanTerms): Cents {
  const fits = (pay: Cents) => {
    const { lines } = simulate(terms, pay);
    const last = lines[lines.length - 1];
    return last.remaining === 0 && last.total - last.insurance <= pay;
  };
  let lo = 0;
  let hi = terms.principal * 2;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (fits(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

export type LoanPosition = {
  paidCount: number;
  remaining: Cents;
  principalRepaid: Cents;
  interestPaid: Cents; // intérêts normaux + différés effectivement débités
  interestRemaining: Cents;
  nextLine: LoanLine | null;
  progress: number; // part du capital remboursée, de 0 à 1
};

/** Situation du prêt à une date : tout ce qui est échu au plus tard ce jour-là est réputé payé. */
export function positionAt(lines: LoanLine[], principal: Cents, isoDate: string): LoanPosition {
  const paid = lines.filter((l) => l.date <= isoDate);
  const future = lines.filter((l) => l.date > isoDate);
  const charged = (l: LoanLine) => l.interest + (l.total > 0 ? l.deferredInterest : 0);
  const principalRepaid = paid.reduce((a, l) => a + l.principal, 0);
  return {
    paidCount: paid.length,
    remaining: paid.length ? paid[paid.length - 1].remaining : principal,
    principalRepaid,
    interestPaid: paid.reduce((a, l) => a + charged(l), 0),
    interestRemaining: future.reduce((a, l) => a + charged(l), 0),
    nextLine: future[0] ?? null,
    progress: principal ? principalRepaid / principal : 0,
  };
}

export type LoanYear = { year: number; principal: Cents; interest: Cents; insurance: Cents; total: Cents };

/** Part intérêts / capital par année civile (les intérêts différés comptent l'année où ils sont débités). */
export function yearlySplit(lines: LoanLine[]): LoanYear[] {
  const years = new Map<number, LoanYear>();
  for (const l of lines) {
    const year = Number(l.date.slice(0, 4));
    const y = years.get(year) ?? { year, principal: 0, interest: 0, insurance: 0, total: 0 };
    y.principal += l.principal;
    y.interest += l.interest + (l.total > 0 ? l.deferredInterest : 0);
    y.insurance += l.insurance;
    y.total += l.total;
    years.set(year, y);
  }
  return [...years.values()].sort((a, b) => a.year - b.year);
}

/**
 * Retrouve les conditions d'un prêt à partir d'un tableau bancaire : durée, franchise (échéances à 0 €)
 * et date de déblocage déduite du prorata des intérêts de la première période.
 */
export function termsFromSchedule(principal: Cents, annualRate: RatePpm, lines: LoanLine[]): LoanTerms {
  if (!lines.length) throw new Error("Tableau d'amortissement vide");
  const first = lines[0];
  const fullMonth = monthlyInterest(principal, annualRate);
  const firstInterest = first.deferredInterest || first.interest;
  const terms: LoanTerms = {
    principal,
    annualRate,
    months: lines.length,
    deferralMonths: lines.filter((l) => l.total === 0).length,
    firstDueDate: first.date,
    insurance: lines.find((l) => l.total > 0)?.insurance ?? 0,
  };
  if (annualRate > 0 && firstInterest !== fullMonth) {
    const days = Math.round((firstInterest * 365 * 1_000_000) / (principal * annualRate));
    terms.disbursementDate = new Date(Date.parse(first.date) - days * DAY_MS).toISOString().slice(0, 10);
  }
  return terms;
}

/** Valeur des actifs nantis / capital restant dû. `null` si plus rien n'est dû. */
export function coverageRatio(pledgedValue: Cents, remaining: Cents): number | null {
  return remaining > 0 ? pledgedValue / remaining : null;
}
