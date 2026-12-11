import { describe, expect, it } from "vitest";
import { diffSnapshots } from "@/lib/excel/diff";
import { readWorkbook, WorkbookStructureError } from "@/lib/excel/read";
import { buildSchedule } from "@/lib/finance/loan";
import { portfolioFromSnapshot, valuationSource } from "@/lib/portfolio/from-snapshot";
import { FAKE_LOAN, fakeWorkbook } from "./fixtures/workbook";

describe("lecture du classeur", () => {
  it("extrait toutes les données de saisie en centimes", async () => {
    const s = await readWorkbook(await fakeWorkbook());
    expect(s.situationDate).toBeNull(); // =AUJOURDHUI() : date dynamique
    expect(s.controlFrom).toBe("2024-01-01");
    expect(s.scpis.map((p) => p.key)).toEqual(["alpha-pierre", "beta-rendement", "gamma-europe"]);
    expect(s.scpis[0]).toMatchObject({ shares: 10, loanAmount: 1_000_000, currentPrice: 101_050, payout: "Mensuel" });
    expect(s.scpis[0].priceSource).toContain("souscription");
    expect(s.scpiLog).toHaveLength(4);
    expect(s.scpiLog[0]).toEqual({ month: "2024-01", income: { "alpha-pierre": 4250, "beta-rendement": null, "gamma-europe": null }, fees: -1000 });
    expect(s.scpiLog[3].income["beta-rendement"]).toBe(6000);
    expect(s.loan).toMatchObject({ bank: "Banque Exemple", principal: 10_000_000, annualRatePpm: 36_000 });
    expect(s.loan.schedule).toEqual(buildSchedule(FAKE_LOAN));
    expect(s.privateEquity.navs[0].navPerShareMicro).toBe(95_123_456);
    expect(s.privateEquity.navs[1].navPerShareMicro).toBeNull();
    expect(s.privateEquity.flows).toEqual([
      { year: 2024, kind: "fees", row: 5, amount: -50_000 },
      { year: 2024, kind: "call", row: 6, amount: -300_000 },
      { year: 2025, kind: "call", row: 6, amount: -100_000 },
    ]);
  });

  it("garde une date de situation figée à la main", async () => {
    const s = await readWorkbook(await fakeWorkbook((wb) => (wb.getWorksheet("Data")!.getCell("C4").value = new Date("2024-05-31T00:00:00Z"))));
    expect(s.situationDate).toBe("2024-05-31");
  });

  it("refuse un classeur dont un libellé a bougé, sans rien lire", async () => {
    const buffer = await fakeWorkbook((wb) => (wb.getWorksheet("Crédit")!.getCell("E7").value = "Intérêts"));
    await expect(readWorkbook(buffer)).rejects.toThrow(WorkbookStructureError);
    await expect(readWorkbook(buffer)).rejects.toThrow(/Crédit!E7/);
  });

  it("refuse un onglet manquant", async () => {
    const buffer = await fakeWorkbook((wb) => wb.removeWorksheet(wb.getWorksheet("Private Equity")!.id));
    await expect(readWorkbook(buffer)).rejects.toThrow(/Private Equity/);
  });

  it("refuse du texte là où un montant est attendu", async () => {
    const buffer = await fakeWorkbook((wb) => (wb.getWorksheet("SCPI")!.getCell("C6").value = "beaucoup"));
    await expect(readWorkbook(buffer)).rejects.toThrow(/SCPI!C6/);
  });
});

describe("aperçu des modifications", () => {
  it("liste tout au premier import puis seulement ce qui change", async () => {
    const before = await readWorkbook(await fakeWorkbook());
    expect(diffSnapshots(null, before).length).toBeGreaterThan(10);
    expect(diffSnapshots(before, before)).toEqual([]);

    const after = await readWorkbook(
      await fakeWorkbook((wb) => {
        wb.getWorksheet("SCPI")!.getCell("E8").value = 12.3;
        wb.getWorksheet("Data")!.getCell("F9").value = 140;
      }),
    );
    const changes = diffSnapshots(before, after);
    expect(changes.map((c) => c.label)).toEqual(["Bêta Rendement · prix de part", "Journal avr. 2024 · Gamma Europe"]);
    expect(changes[1].before).toBe("vide");
    expect(changes[1].after.replace(/\s/g, " ")).toBe("12,30 €");
  });

  it("signale une donnée disparue", async () => {
    const before = await readWorkbook(await fakeWorkbook());
    const after = { ...before, scpiLog: before.scpiLog.slice(0, 3) };
    expect(diffSnapshots(before, after).some((c) => c.after === "supprimé")).toBe(true);
  });
});

describe("modèle générique", () => {
  it("traduit l'import sans rien inventer", async () => {
    const p = portfolioFromSnapshot(await readWorkbook(await fakeWorkbook()), "2024-06-15");
    expect(p.situationDate).toBe("2024-06-15");
    expect(p.assets.filter((a) => a.class === "scpi")).toHaveLength(3);

    const alpha = p.valuations.find((v) => v.assetId === "scpi:alpha-pierre")!;
    expect(alpha).toMatchObject({ value: 1_010_500, unitPrice: 101_050, source: "subscription" });

    // PE : 100 parts × (VL 95,123456 + 0 € appelé depuis la VL : 40 € par part à la VL comme aujourd'hui) = 9 512,35 €
    const pe = p.valuations.find((v) => v.assetId === "pe:fund")!;
    expect(pe).toMatchObject({ value: 951_235, source: "nav", date: "2024-03-31" });
    expect(p.assets.find((a) => a.id === "pe:fund")).toMatchObject({ acquisitionCost: 450_000, units: 100 });

    const kinds = new Set(p.cashFlows.map((f) => f.kind));
    expect(kinds).toEqual(new Set(["distribution", "fee", "loan-payment", "capital-call"]));
    expect(p.cashFlows.every((f, i, all) => i === 0 || all[i - 1].date <= f.date)).toBe(true);
    // Seules les échéances passées et non nulles deviennent des flux.
    expect(p.cashFlows.filter((f) => f.kind === "loan-payment").every((f) => f.date <= "2024-06-15" && f.amount < 0)).toBe(true);
    expect(p.liabilities[0]).toMatchObject({ principal: 10_000_000, lender: "Banque Exemple" });
  });

  it("ignore les mois postérieurs à la situation et les valorisations incomplètes", async () => {
    const s = await readWorkbook(await fakeWorkbook());
    const p = portfolioFromSnapshot({ ...s, situationDate: "2024-02-15", scpis: s.scpis.map((x, i) => (i === 2 ? { ...x, shares: null } : x)) }, "2030-01-01");
    expect(p.cashFlows.filter((f) => f.kind === "distribution").every((f) => f.date <= "2024-02-15")).toBe(true);
    expect(p.valuations.some((v) => v.assetId === "scpi:gamma-europe")).toBe(false);
    const noPe = portfolioFromSnapshot({ ...s, privateEquity: { ...s.privateEquity, engagement: null } }, "2024-06-15");
    expect(noPe.assets.some((a) => a.class === "private-equity")).toBe(false);
  });

  it("reconnaît la source d'une valorisation", () => {
    expect(valuationSource("Valeur de retrait au 01/01")).toBe("withdrawal");
    expect(valuationSource(null)).toBe("manual");
    expect(valuationSource("Prix de souscription. Valeur de retrait plus basse.")).toBe("subscription");
    expect(valuationSource("Marché secondaire (prix de souscription historique plus haut)")).toBe("secondary");
  });
});
