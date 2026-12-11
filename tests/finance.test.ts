import { describe, expect, it } from "vitest";
import {
  addMonths,
  annuity,
  buildSchedule,
  coverageRatio,
  positionAt,
  solvePayment,
  termsFromSchedule,
  yearlySplit,
  type LoanTerms,
} from "@/lib/finance/loan";
import { formatEUR, roundDiv, sum, toCents, toRatePpm } from "@/lib/finance/money";

// Données fictives : aucun chiffre réel dans le dépôt.
const simple: LoanTerms = { principal: 10_000_000, annualRate: 36_000, months: 120, deferralMonths: 0, firstDueDate: "2025-01-10" };
const deferred: LoanTerms = { principal: 20_000_000, annualRate: 48_000, months: 240, deferralMonths: 6, firstDueDate: "2025-03-05", disbursementDate: "2025-02-20" };

describe("montants", () => {
  it("convertit les euros en centimes sans erreur de flottant", () => {
    expect(toCents(0.1 + 0.2)).toBe(30);
    expect(toCents(940.77)).toBe(94077);
    expect(toCents(-56.5)).toBe(-5650);
    expect(() => toCents(Number.NaN)).toThrow();
  });
  it("convertit les taux et rejette l'absurde", () => {
    expect(toRatePpm(0.0515)).toBe(51_500);
    expect(() => toRatePpm(1.5)).toThrow();
    expect(() => toRatePpm(-0.01)).toThrow();
  });
  it("arrondit demi vers le haut", () => {
    expect(roundDiv(5, 2)).toBe(3);
    expect(roundDiv(4, 2)).toBe(2);
    expect(roundDiv(65256_517, 1000)).toBe(65257);
  });
  it("formate en euros fr-FR", () => {
    expect(formatEUR(123456).replace(/\s/g, " ")).toBe("1 234,56 €");
    expect(formatEUR(123456, { round: true }).replace(/\s/g, " ")).toBe("1 235 €");
    expect(sum([1, 2, 3])).toBe(6);
  });
});

describe("dates", () => {
  it("ajoute des mois en gardant le jour, borné à la fin du mois", () => {
    expect(addMonths("2025-01-31", 1)).toBe("2025-02-28");
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addMonths("2025-11-05", 2)).toBe("2026-01-05");
  });
});

describe("prêt amortissable classique", () => {
  const lines = buildSchedule(simple);

  it("retrouve l'échéance de la formule d'annuité", () => {
    expect(Math.abs(solvePayment(simple) - annuity(simple.principal, simple.annualRate, simple.months))).toBeLessThanOrEqual(1);
  });
  it("rembourse exactement le capital", () => {
    expect(lines).toHaveLength(120);
    expect(sum(lines.map((l) => l.principal))).toBe(simple.principal);
    expect(lines.at(-1)!.remaining).toBe(0);
  });
  it("calcule les intérêts sur le capital restant dû", () => {
    expect(lines[0].interest).toBe(30_000); // 100 000 € × 3,6 % / 12
    expect(lines[1].interest).toBe(roundDiv(lines[0].remaining * 36_000, 12_000_000));
  });
  it("gère un taux nul", () => {
    expect(annuity(120_000, 0, 12)).toBe(10_000);
    expect(buildSchedule({ ...simple, annualRate: 0, months: 12, principal: 120_000 }).every((l) => l.interest === 0)).toBe(true);
  });
  it("refuse une durée nulle", () => {
    expect(() => annuity(1000, 1000, 0)).toThrow();
  });
});

describe("prêt avec franchise et intérêts différés", () => {
  const lines = buildSchedule(deferred);
  const deferralTotal = sum(lines.slice(0, 6).map((l) => l.deferredInterest));

  it("ne débite rien pendant la franchise et capitalise les intérêts", () => {
    expect(lines.slice(0, 6).every((l) => l.total === 0 && l.principal === 0)).toBe(true);
    expect(lines[5].remaining).toBe(deferred.principal + deferralTotal);
  });
  it("proratise la première période à la date de déblocage", () => {
    expect(lines[0].deferredInterest).toBe(roundDiv(deferred.principal * 48_000 * 13, 365_000_000));
    expect(lines[1].deferredInterest).toBe(80_000);
  });
  it("rembourse le différé avant d'amortir le capital", () => {
    const firstAmort = lines.findIndex((l) => l.principal > 0);
    expect(sum(lines.slice(6, firstAmort + 1).map((l) => l.deferredInterest))).toBe(deferralTotal);
    expect(lines.slice(6, firstAmort).every((l) => l.principal === 0)).toBe(true);
  });
  it("garde une échéance constante et solde le prêt", () => {
    const pay = solvePayment(deferred);
    expect(lines.slice(6, -1).every((l) => l.total === pay)).toBe(true);
    expect(lines.at(-1)!.total).toBeLessThanOrEqual(pay);
    expect(lines.at(-1)!.remaining).toBe(0);
  });
  it("retrouve les conditions depuis le tableau", () => {
    const terms = termsFromSchedule(deferred.principal, deferred.annualRate, lines);
    expect(terms).toMatchObject({ months: 240, deferralMonths: 6, firstDueDate: "2025-03-05", disbursementDate: "2025-02-20" });
    expect(buildSchedule(terms)).toEqual(lines);
    expect(termsFromSchedule(simple.principal, simple.annualRate, buildSchedule(simple)).disbursementDate).toBeUndefined();
    expect(() => termsFromSchedule(1, 1, [])).toThrow();
    // Cas limites : taux nul, tableau encore entièrement en franchise.
    expect(termsFromSchedule(120_000, 0, buildSchedule({ ...simple, annualRate: 0, months: 12, principal: 120_000 })).disbursementDate).toBeUndefined();
    expect(termsFromSchedule(deferred.principal, deferred.annualRate, lines.slice(0, 3)).insurance).toBe(0);
  });
  it("s'arrête plus tôt si l'échéance imposée est plus forte", () => {
    const fast = buildSchedule(deferred, solvePayment(deferred) * 2);
    expect(fast.length).toBeLessThan(240);
    expect(fast.at(-1)!.remaining).toBe(0);
  });
});

describe("situation et répartition", () => {
  const lines = buildSchedule({ ...deferred, insurance: 1_000 });

  it("donne la situation à une date", () => {
    const before = positionAt(lines, deferred.principal, "2025-01-01");
    expect(before).toMatchObject({ paidCount: 0, remaining: deferred.principal, principalRepaid: 0, interestPaid: 0, progress: 0 });
    expect(before.nextLine?.n).toBe(1);

    const mid = positionAt(lines, deferred.principal, lines[59].date);
    expect(mid.paidCount).toBe(60);
    expect(mid.remaining).toBe(lines[59].remaining);
    expect(mid.progress).toBeGreaterThan(0);
    expect(mid.interestPaid + mid.interestRemaining).toBe(sum(lines.map((l) => l.interest + (l.total > 0 ? l.deferredInterest : 0))));

    const end = positionAt(lines, deferred.principal, "2100-01-01");
    expect(end).toMatchObject({ remaining: 0, progress: 1, nextLine: null, interestRemaining: 0 });
    expect(positionAt([], 0, "2025-01-01").progress).toBe(0);
  });
  it("répartit intérêts et capital par année civile", () => {
    const years = yearlySplit(lines);
    expect(years[0].year).toBe(2025);
    expect(sum(years.map((y) => y.principal))).toBe(deferred.principal);
    expect(sum(years.map((y) => y.total))).toBe(sum(lines.map((l) => l.total)));
    expect(years[0].insurance).toBe(1_000 * lines.filter((l) => l.date < "2026" && l.total > 0).length);
  });
  it("calcule le ratio de couverture", () => {
    expect(coverageRatio(150_000, 100_000)).toBe(1.5);
    expect(coverageRatio(150_000, 0)).toBeNull();
  });
});
