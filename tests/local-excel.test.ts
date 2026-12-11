// Test sur le VRAI classeur, exécuté seulement si ATLAS_EXCEL_PATH est défini (jamais en CI, aucune donnée
// réelle dans le dépôt). Il prouve que le calcul reproduit le tableau bancaire au centime près.
import { readFileSync } from "node:fs";
import { config } from "dotenv";
import { describe, expect, it } from "vitest";
import { buildSchedule, solvePayment, termsFromSchedule } from "@/lib/finance/loan";
import { readWorkbook } from "@/lib/excel/read";

config({ path: ".env.local", quiet: true });
const path = process.env.ATLAS_EXCEL_PATH;

describe.skipIf(!path)("classeur réel", () => {
  it("se lit, passe le contrôle de structure et le calcul retrouve le tableau bancaire", async () => {
    const snapshot = await readWorkbook(readFileSync(path!));
    const { loan } = snapshot;
    expect(loan.schedule.length).toBeGreaterThan(0);
    expect(snapshot.scpis).toHaveLength(3);

    const terms = termsFromSchedule(loan.principal, loan.annualRatePpm, loan.schedule);
    // La banque arrondit son échéance à sa façon : le calcul doit tomber à moins de 0,2 %…
    expect(Math.abs(solvePayment(terms) - loan.payment) / loan.payment).toBeLessThan(0.002);
    // …et, à échéance égale, reproduire chaque ligne du tableau au centime.
    expect(buildSchedule(terms, loan.payment)).toEqual(loan.schedule);
  });
});
