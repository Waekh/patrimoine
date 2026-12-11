import { formatEUR } from "@/lib/finance/money";
import type { Snapshot } from "./snapshot";

export type Change = { key: string; label: string; before: string; after: string };

type Fact = { label: string; value: string };

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const m = (c: number | null) => (c === null ? "vide" : formatEUR(c));
const t = (v: string | number | null) => (v === null ? "vide" : String(v));

/** Aplatit un import en faits lisibles, pour comparer deux versions ligne à ligne. */
export function facts(s: Snapshot): Map<string, Fact> {
  const out = new Map<string, Fact>();
  const add = (key: string, label: string, value: string) => out.set(key, { label, value });

  add("situation", "Date de situation", s.situationDate ?? "aujourd'hui (automatique)");
  add("controlFrom", "Contrôle de saisie à partir du", t(s.controlFrom));
  for (const p of s.scpis) {
    add(`scpi.${p.key}.shares`, `${p.name} · nombre de parts`, t(p.shares));
    add(`scpi.${p.key}.loan`, `${p.name} · prêt affecté`, m(p.loanAmount));
    add(`scpi.${p.key}.price`, `${p.name} · prix de part`, m(p.currentPrice));
    add(`scpi.${p.key}.source`, `${p.name} · source du prix`, t(p.priceSource));
    add(`scpi.${p.key}.payout`, `${p.name} · versement`, t(p.payout));
  }
  const names = Object.fromEntries(s.scpis.map((p) => [p.key, p.name]));
  for (const row of s.scpiLog) {
    for (const [key, v] of Object.entries(row.income)) add(`log.${row.month}.${key}`, `Journal ${monthLabel(row.month)} · ${names[key] ?? key}`, m(v));
    add(`log.${row.month}.fees`, `Journal ${monthLabel(row.month)} · frais`, m(row.fees));
  }
  const l = s.loan;
  add("loan.principal", "Prêt · montant", m(l.principal));
  add("loan.rate", "Prêt · taux", `${(l.annualRatePpm / 10_000).toLocaleString("fr-FR")} %`);
  add("loan.payment", "Prêt · mensualité", m(l.payment));
  add("loan.insurance", "Prêt · assurance", m(l.insurance));
  // Le tableau d'amortissement est résumé : 300 lignes n'apporteraient rien à l'aperçu.
  add("loan.schedule", "Prêt · tableau d'amortissement", `${l.schedule.length} échéances, total ${formatEUR(l.schedule.reduce((a, x) => a + x.total, 0))}`);
  const pe = s.privateEquity;
  add("pe.engagement", "Private equity · engagement", m(pe.engagement));
  add("pe.class", "Private equity · catégorie de parts", t(pe.shareClass));
  add("pe.navDate", "Private equity · date de VL", t(pe.navDate));
  add("pe.called", "Private equity · appelé par part à la VL", m(pe.calledPerShareAtNav));
  for (const n of pe.navs) add(`pe.nav.${n.shareClass}`, `Private equity · VL ${n.shareClass}`, n.navPerShareMicro === null ? "vide" : `${(n.navPerShareMicro / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 6 })} €`);
  for (const f of pe.flows) add(`pe.flow.${f.year}.${f.row}`, `Private equity · ${f.year} · ${f.kind === "fees" ? "frais" : f.kind === "call" ? `appel (ligne ${f.row})` : "distribution"}`, m(f.amount));
  return out;
}

export function diffSnapshots(before: Snapshot | null, after: Snapshot): Change[] {
  const a = before ? facts(before) : new Map<string, Fact>();
  const b = facts(after);
  const changes: Change[] = [];
  for (const [key, fact] of b) {
    const prev = a.get(key)?.value ?? "vide";
    if (prev !== fact.value) changes.push({ key, label: fact.label, before: prev, after: fact.value });
  }
  for (const [key, fact] of a) if (!b.has(key) && fact.value !== "vide") changes.push({ key, label: fact.label, before: fact.value, after: "supprimé" });
  return changes;
}
