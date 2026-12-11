import { z } from "zod";

const cents = z.number().int();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const month = z.string().regex(/^\d{4}-\d{2}$/);

export const snapshotSchema = z.object({
  /** null : la date de situation suit le jour courant (=AUJOURDHUI() dans l'Excel). */
  situationDate: isoDate.nullable(),
  controlFrom: isoDate.nullable(),
  scpis: z.array(
    z.object({
      key: z.string(),
      name: z.string(),
      shares: z.number().nullable(),
      loanAmount: cents.nullable(),
      currentPrice: cents.nullable(),
      priceSource: z.string().nullable(),
      payout: z.string().nullable(),
    }),
  ),
  /** Montant null = case vide dans l'Excel (rien saisi), à distinguer de 0 (« rien reçu »). */
  scpiLog: z.array(z.object({ month, income: z.record(z.string(), cents.nullable()), fees: cents.nullable() })),
  loan: z.object({
    bank: z.string().nullable(),
    contract: z.string().nullable(),
    principal: cents,
    annualRatePpm: z.number().int(),
    payment: cents,
    insurance: cents,
    termsLabel: z.string().nullable(),
    schedule: z.array(
      z.object({
        n: z.number().int(),
        date: isoDate,
        principal: cents,
        interest: cents,
        deferredInterest: cents,
        insurance: cents,
        total: cents,
        remaining: cents,
      }),
    ),
  }),
  privateEquity: z.object({
    fund: z.string().nullable(),
    engagement: cents.nullable(),
    shareClass: z.string().nullable(),
    navDate: isoDate.nullable(),
    calledPerShareAtNav: cents.nullable(),
    navs: z.array(z.object({ shareClass: z.string(), isin: z.string().nullable(), navPerShareMicro: z.number().int().nullable() })),
    flows: z.array(z.object({ year: z.number().int(), kind: z.enum(["fees", "call", "distribution"]), row: z.number().int(), amount: cents })),
  }),
});

export type Snapshot = z.infer<typeof snapshotSchema>;
