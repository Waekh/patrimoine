import type { LoanLine } from "@/lib/finance/loan";
import type { Cents, RatePpm } from "@/lib/finance/money";

// Modèle générique : toute classe d'actif s'y ramène, quelle que soit sa source (Excel, saisie Atlas…).

export type AssetClass = "scpi" | "private-equity" | "cash" | "real-estate" | "other";
export type ValuationSource = "subscription" | "withdrawal" | "secondary" | "nav" | "manual";
export type CashFlowKind = "distribution" | "loan-payment" | "fee" | "contribution" | "capital-call" | "tax";

export type Entity = { id: string; name: string; kind: "person" | "company"; taxRegime: "IR" | "IS" | null };

export type Asset = {
  id: string;
  entityId: string;
  class: AssetClass;
  name: string;
  units: number | null;
  acquisitionCost: Cents | null;
  /** Champs propres au module de la classe d'actif (fréquence de versement, ISIN…). */
  details: Record<string, string | number | null>;
};

export type Valuation = { assetId: string; date: string; value: Cents; unitPrice: Cents | null; source: ValuationSource; note: string | null };

/** Montant signé : positif = encaissé, négatif = décaissé. */
export type CashFlow = { id: string; entityId: string; assetId: string | null; liabilityId: string | null; date: string; amount: Cents; kind: CashFlowKind };

export type Liability = { id: string; entityId: string; name: string; lender: string | null; principal: Cents; annualRate: RatePpm; payment: Cents; schedule: LoanLine[] };

export type Collateral = { liabilityId: string; assetId: string };

export type Portfolio = {
  situationDate: string;
  entities: Entity[];
  assets: Asset[];
  valuations: Valuation[];
  cashFlows: CashFlow[];
  liabilities: Liability[];
  collaterals: Collateral[];
};
