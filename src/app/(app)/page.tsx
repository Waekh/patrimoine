import Link from "next/link";
import { AchievementsGrid } from "@/components/home/achievements-grid";
import { AlertsList } from "@/components/home/alerts-list";
import { AllocationBar } from "@/components/home/allocation-bar";
import { ArcadeScore } from "@/components/home/arcade-score";
import { formatDate, formatEur } from "@/components/home/format";
import { LoanXpBar } from "@/components/home/loan-xp-bar";
import { MonthlyFlowsChart } from "@/components/home/monthly-flows-chart";
import { PixelScene, type SceneBuilding } from "@/components/home/pixel-scene";
import { currentSnapshot } from "@/lib/excel/sync";
import { positionAt } from "@/lib/finance/loan";
import { achievements, loanLevel } from "@/lib/game/achievements";
import { portfolioFromSnapshot } from "@/lib/portfolio/from-snapshot";
import {
  CLASS_LABELS,
  alerts,
  allocationByAsset,
  latestValues,
  monthlyFlows,
  netWorth,
  selfFinancing,
} from "@/lib/portfolio/metrics";

export default async function HomePage() {
  const current = await currentSnapshot();
  if (!current) {
    return (
      <section className="pt-10">
        <p className="text-sm text-fg-muted">Patrimoine net</p>
        <p className="amount mt-2 text-6xl font-medium tracking-tight text-fg-subtle">—</p>
        <div className="glass mt-12 max-w-xl p-6">
          <h2 className="font-medium">Aucune donnée pour l&apos;instant</h2>
          <p className="mt-2 text-sm text-fg-muted text-pretty">
            Importe ton classeur de suivi depuis la page{" "}
            <Link href="/sync" className="text-accent underline-offset-4 hover:underline">
              Synchronisation
            </Link>
            .
          </p>
        </div>
      </section>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const portfolio = portfolioFromSnapshot(current.snapshot, today);
  const nw = netWorth(portfolio);
  const values = latestValues(portfolio);
  const assetIndexById = new Map(portfolio.assets.map((a, i) => [a.id, i]));
  const lastMonth = portfolio.situationDate.slice(0, 7);

  const buildings: SceneBuilding[] = portfolio.assets
    .map((a, index) => {
      const value = values.get(a.id) ?? 0;
      const lastMonthRent =
        a.class === "scpi"
          ? portfolio.cashFlows
              .filter(
                (f) =>
                  f.assetId === a.id &&
                  f.kind === "distribution" &&
                  f.amount > 0 &&
                  f.date.startsWith(lastMonth),
              )
              .reduce((sum, f) => sum + f.amount, 0)
          : 0;
      return {
        id: a.id,
        name: a.name,
        classLabel: CLASS_LABELS[a.class],
        value,
        colorIndex: index,
        paidRentLastMonth: lastMonthRent > 0,
        lastMonthRent,
      };
    })
    .filter((b) => b.value > 0);

  const loan = portfolio.liabilities[0] ?? null;
  const loanPos = loan ? positionAt(loan.schedule, loan.principal, portfolio.situationDate) : null;
  const level = loanPos ? loanLevel(loanPos.progress) : null;
  const lastDueDate = loan && loan.schedule.length > 0 ? loan.schedule[loan.schedule.length - 1].date : null;

  const flows = monthlyFlows(portfolio, 12);
  const sf = selfFinancing(flows);
  const alloc = allocationByAsset(portfolio).map((item) => ({
    ...item,
    colorIndex: assetIndexById.get(item.key) ?? 0,
  }));
  const achievementList = achievements(portfolio);
  const alertList = alerts(portfolio);

  return (
    <div className="space-y-6 pt-4">
      {/* En-tête : score arcade + synthèse actifs / dettes */}
      <section className="flex flex-wrap items-end justify-between gap-6">
        <ArcadeScore value={nw.net} />
        <div className="flex flex-wrap gap-6 text-xs text-fg-muted">
          <div>
            <p className="text-fg-subtle">Actifs valorisés</p>
            <p className="amount mt-0.5 text-base font-medium text-fg">{formatEur(nw.assets)}</p>
          </div>
          <div>
            <p className="text-fg-subtle">Capital restant dû</p>
            <p className="amount mt-0.5 text-base font-medium text-fg">{formatEur(nw.liabilities)}</p>
          </div>
          <div>
            <p className="text-fg-subtle">Situation au</p>
            <p className="mt-0.5 text-base font-medium text-fg">{formatDate(portfolio.situationDate)}</p>
          </div>
        </div>
      </section>

      {/* Scène pixel art */}
      <PixelScene
        buildings={buildings}
        loan={
          loan && loanPos
            ? { name: loan.name, repaidShare: loanPos.progress, lastDueDate }
            : null
        }
      />

      {/* Barre d'XP du prêt */}
      {loan && loanPos && level && (
        <LoanXpBar
          loanName={loan.name}
          level={level}
          repaidShare={loanPos.progress}
          principalRepaid={loanPos.principalRepaid}
          principal={loan.principal}
          remaining={loanPos.remaining}
          lastDueDate={lastDueDate}
        />
      )}

      {/* Flux 12 mois + Répartition */}
      <div className="grid gap-6 lg:grid-cols-2">
        <MonthlyFlowsChart flows={flows} selfFinancingRatio={sf} />
        <AllocationBar items={alloc} />
      </div>

      {/* Succès */}
      <AchievementsGrid items={achievementList} />

      {/* Alertes */}
      <AlertsList items={alertList} />
    </div>
  );
}
