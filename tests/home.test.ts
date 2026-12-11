import { describe, expect, it } from "vitest";
import { achievements, loanLevel } from "@/lib/game/achievements";
import { readWorkbook } from "@/lib/excel/read";
import { positionAt } from "@/lib/finance/loan";
import { portfolioFromSnapshot } from "@/lib/portfolio/from-snapshot";
import { allocationByAsset, allocationByClass, alerts, latestValues, monthlyFlows, netWorth, selfFinancing } from "@/lib/portfolio/metrics";
import type { Portfolio } from "@/lib/portfolio/model";
import { fakeWorkbook } from "./fixtures/workbook";

const portfolio = async (today = "2024-06-15") => portfolioFromSnapshot(await readWorkbook(await fakeWorkbook()), today);

describe("indicateurs patrimoniaux", () => {
  it("calcule le patrimoine net : actifs valorisés moins capital restant dû", async () => {
    const p = await portfolio();
    const nw = netWorth(p);
    // SCPI : 10 × 1 010,50 + 20 × 150 + 5 × 180 ; PE : 9 512,35
    expect(nw.assets).toBe(1_010_500 + 300_000 + 90_000 + 951_235);
    expect(nw.liabilities).toBe(positionAt(p.liabilities[0].schedule, p.liabilities[0].principal, "2024-06-15").remaining);
    expect(nw.net).toBe(nw.assets - nw.liabilities);
  });

  it("garde la dernière valorisation, en ignorant le futur", async () => {
    const p = await portfolio();
    const withHistory: Portfolio = {
      ...p,
      valuations: [
        ...p.valuations,
        { assetId: "scpi:alpha-pierre", date: "2023-01-01", value: 1, unitPrice: null, source: "manual", note: null },
        { assetId: "scpi:alpha-pierre", date: "2099-01-01", value: 2, unitPrice: null, source: "manual", note: null },
      ],
    };
    expect(latestValues(withHistory).get("scpi:alpha-pierre")).toBe(1_010_500);
  });

  it("répartit par classe et par actif, triés du plus gros au plus petit", async () => {
    const p = await portfolio();
    const byClass = allocationByClass(p);
    expect(byClass.map((a) => a.key)).toEqual(["scpi", "private-equity"]);
    expect(byClass.reduce((a, b) => a + b.share, 0)).toBeCloseTo(1);
    const byAsset = allocationByAsset(p);
    expect(byAsset[0].key).toBe("scpi:alpha-pierre");
    expect(byAsset).toHaveLength(4);
    expect(allocationByClass({ ...p, valuations: [] })).toEqual([]);
    expect(allocationByAsset({ ...p, valuations: [] })).toEqual([]);
  });

  it("donne les flux des 12 derniers mois sans le private equity", async () => {
    const flows = monthlyFlows(await portfolio());
    expect(flows).toHaveLength(12);
    expect(flows[11].month).toBe("2024-06");
    expect(flows[0].month).toBe("2023-07");
    const jan = flows.find((f) => f.month === "2024-01")!;
    expect(jan).toMatchObject({ income: 4250, fees: -1000, loan: 0 });
    expect(jan.net).toBe(3250);
    expect(flows.find((f) => f.month === "2024-04")!.loan).toBeLessThan(0);
  });

  it("mesure l'autofinancement", () => {
    expect(selfFinancing([{ month: "2024-01", income: 500, loan: -1000, fees: 0, net: -500 }])).toBe(0.5);
    expect(selfFinancing([{ month: "2024-01", income: 500, loan: 0, fees: 0, net: 500 }])).toBeNull();
  });

  it("lève les alertes utiles, sans en inventer", async () => {
    const p = await portfolio();
    const ids = alerts(p).map((a) => a.id);
    expect(ids).toContain("tax:sci");
    expect(ids).toContain("collateral:loan");
    expect(ids).toContain("next:loan");

    const pledged = { ...p, collaterals: [{ liabilityId: "loan", assetId: "scpi:gamma-europe" }] };
    expect(alerts(pledged).find((a) => a.id === "coverage:loan")?.tone).toBe("warn");
    expect(alerts(pledged, { coverageThreshold: 0 }).some((a) => a.id === "coverage:loan")).toBe(false);

    const unvalued = { ...p, valuations: p.valuations.filter((v) => v.assetId !== "pe:fund"), entities: [{ ...p.entities[0], taxRegime: "IS" as const }] };
    const ids2 = alerts(unvalued).map((a) => a.id);
    expect(ids2).toContain("value:pe:fund");
    expect(ids2).not.toContain("tax:sci");

    const ended = await portfolio("2100-01-01");
    expect(alerts({ ...ended, collaterals: [{ liabilityId: "loan", assetId: "scpi:gamma-europe" }] }).some((a) => a.id.startsWith("next:") || a.id.startsWith("coverage:"))).toBe(false);
  });
});

describe("succès du jeu", () => {
  it("se débloquent à la date réelle où le palier est franchi", async () => {
    const list = achievements(await portfolio());
    const get = (id: string) => list.find((a) => a.id === id)!;
    expect(get("first-income:scpi:alpha-pierre").unlockedAt).toBe("2024-01-01");
    expect(get("first-income:scpi:beta-rendement").unlockedAt).toBe("2024-04-01");
    expect(get("first-income:scpi:gamma-europe").unlockedAt).toBeNull();
    expect(get("income:100000").unlockedAt).toBeNull(); // 230 € cumulés < 1 000 €
    expect(get("deferral:loan").unlockedAt).not.toBeNull();
    expect(get("loan:loan:100").unlockedAt).toBeNull();
  });

  it("ne révèle rien qui soit postérieur à la date de situation", async () => {
    const early = achievements(await portfolio("2024-02-15"));
    expect(early.find((a) => a.id === "deferral:loan")!.unlockedAt).toBeNull();
    const late = achievements(await portfolio("2100-01-01"));
    expect(late.find((a) => a.id === "loan:loan:100")!.unlockedAt).not.toBeNull();
  });

  it("repère un mois autofinancé et les paliers de revenus", async () => {
    const p = await portfolio();
    const rich: Portfolio = {
      ...p,
      cashFlows: [...p.cashFlows, { id: "x", entityId: "sci", assetId: "scpi:gamma-europe", liabilityId: null, date: "2024-05-15", amount: 2_000_000, kind: "distribution" as const }].sort((a, b) =>
        a.date.localeCompare(b.date),
      ),
    };
    const list = achievements(rich);
    expect(list.find((a) => a.id === "self-financed-month")!.unlockedAt).toBe("2024-05-01");
    expect(list.find((a) => a.id === "income:1000000")!.unlockedAt).toBe("2024-05-15");
    expect(achievements(p).find((a) => a.id === "self-financed-month")!.unlockedAt).toBeNull();
  });

  it("ne propose pas de succès de différé sans franchise", async () => {
    const p = await portfolio();
    const noDeferral = { ...p, liabilities: p.liabilities.map((l) => ({ ...l, schedule: l.schedule.filter((x) => x.total > 0) })) };
    expect(achievements(noDeferral).some((a) => a.id.startsWith("deferral:"))).toBe(false);
  });

  it("calcule niveau et barre d'XP du prêt", () => {
    expect(loanLevel(0)).toEqual({ level: 1, progress: 0, nextAt: 0.05 });
    expect(loanLevel(0.0725).level).toBe(2);
    expect(loanLevel(0.0725).progress).toBeCloseTo(0.45);
    expect(loanLevel(1)).toEqual({ level: 21, progress: 1, nextAt: 1 });
    expect(loanLevel(-1).level).toBe(1);
  });
});
