import type { Cents } from "@/lib/finance/money";

const eurFull = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const eurPrecise = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const monthFmt = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "2-digit", timeZone: "UTC" });
const monthLongFmt = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const dayFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function formatEur(cents: Cents, precise = false): string {
  return (precise ? eurPrecise : eurFull).format(cents / 100);
}

export function formatMonthShort(ym: string): string {
  return monthFmt.format(new Date(`${ym}-01T00:00:00Z`)).replace(".", "");
}

export function formatMonthLong(ym: string): string {
  return monthLongFmt.format(new Date(`${ym}-01T00:00:00Z`));
}

export function formatDate(iso: string): string {
  return dayFmt.format(new Date(`${iso}T00:00:00Z`));
}

/** Couleur catégorielle stable, indexée par l'ordre de l'actif (jamais son rang). */
export function categoryColorVar(assetIndex: number): string {
  return `var(--cat-${((assetIndex % 4) + 4) % 4})`;
}
