// Tous les montants sont des centimes entiers. Les taux sont en millionièmes (ppm) : 5,15 % = 51 500.
export type Cents = number;
export type RatePpm = number;

export const PPM = 1_000_000;

/** Convertit un nombre lu dans Excel (euros, flottant) en centimes. */
export function toCents(euros: number): Cents {
  if (!Number.isFinite(euros)) throw new Error(`Montant invalide : ${euros}`);
  // L'arrondi à 1e-6 près absorbe le bruit des flottants (ex. 0.1 + 0.2).
  return Math.round(Math.round(euros * 1e6) / 1e4);
}

export function toRatePpm(rate: number): RatePpm {
  if (!Number.isFinite(rate) || rate < 0 || rate > 1) throw new Error(`Taux invalide : ${rate}`);
  return Math.round(rate * PPM);
}

/** Division entière arrondie au plus proche, demi vers le haut (convention bancaire). */
export function roundDiv(numerator: number, denominator: number): number {
  const q = numerator / denominator;
  return Math.floor(q + 0.5 + 1e-9);
}

const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const eurRound = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

export function formatEUR(cents: Cents, opts: { round?: boolean } = {}): string {
  return (opts.round ? eurRound : eur).format(cents / 100);
}

export const sum = (values: Cents[]): Cents => values.reduce((a, b) => a + b, 0);
