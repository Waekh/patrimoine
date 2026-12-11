// Correspondance entre le classeur de suivi et Atlas. Si tu déplaces une ligne ou une colonne dans
// l'Excel, c'est ce fichier qu'il faut ajuster : le contrôle de structure refusera sinon l'import.

export const SHEETS = { data: "Data", scpi: "SCPI", loan: "Crédit", pe: "Private Equity" } as const;

/** Libellés attendus à des adresses fixes : la garantie qu'on lit au bon endroit. */
export const STRUCTURE_CHECKS: { sheet: string; cell: string; expected: string }[] = [
  { sheet: SHEETS.data, cell: "B4", expected: "Date de situation" },
  { sheet: SHEETS.data, cell: "B7", expected: "SCPI" },
  { sheet: SHEETS.data, cell: "C7", expected: "Nb parts" },
  { sheet: SHEETS.data, cell: "D7", expected: "Prêt achat parts" },
  { sheet: SHEETS.data, cell: "F7", expected: "Prix de part actuel" },
  { sheet: SHEETS.data, cell: "B11", expected: "Total" },
  { sheet: SHEETS.data, cell: "B15", expected: "Engagement" },
  { sheet: SHEETS.data, cell: "B16", expected: "Catégorie de parts" },
  { sheet: SHEETS.data, cell: "B19", expected: "Date de cette VL" },
  { sheet: SHEETS.data, cell: "B20", expected: "Appelé par part à cette date" },
  { sheet: SHEETS.data, cell: "B28", expected: "Montant du prêt" },
  { sheet: SHEETS.data, cell: "B29", expected: "Taux fixe (hors assurance)" },
  { sheet: SHEETS.data, cell: "B30", expected: "Mensualité" },
  { sheet: SHEETS.data, cell: "B33", expected: "Assurance" },
  { sheet: SHEETS.scpi, cell: "B4", expected: "Date" },
  { sheet: SHEETS.scpi, cell: "F4", expected: "Frais" },
  { sheet: SHEETS.loan, cell: "B7", expected: "N°" },
  { sheet: SHEETS.loan, cell: "C7", expected: "Date" },
  { sheet: SHEETS.loan, cell: "D7", expected: "Amortissement" },
  { sheet: SHEETS.loan, cell: "E7", expected: "Intérêts normaux" },
  { sheet: SHEETS.loan, cell: "F7", expected: "Intérêts différés" },
  { sheet: SHEETS.loan, cell: "G7", expected: "Assurance" },
  { sheet: SHEETS.loan, cell: "H7", expected: "Total à payer" },
  { sheet: SHEETS.loan, cell: "I7", expected: "Capital restant dû" },
  { sheet: SHEETS.pe, cell: "B4", expected: "Flux par année" },
  { sheet: SHEETS.pe, cell: "B5", expected: "Frais d'entrée (5 %)" },
  { sheet: SHEETS.pe, cell: "B15", expected: "Distributions reçues" },
];

export const DATA = {
  situationDate: "C4",
  controlFrom: "C5",
  scpiRows: [8, 9, 10],
  scpiCols: { name: "B", shares: "C", loanAmount: "D", currentPrice: "F", priceSource: "H", payout: "I" },
  pe: { fund: "C14", engagement: "C15", shareClass: "C16", navDate: "C19", calledPerShareAtNav: "C20", navRows: [15, 16, 17, 18, 19], navCols: { shareClass: "E", isin: "F", nav: "G" } },
  loan: { bank: "C26", contract: "C27", principal: "C28", rate: "C29", payment: "C30", terms: "C31", dates: "C32", insurance: "C33" },
} as const;

/** Journal mensuel : une ligne par mois. Colonnes de saisie dans l'ordre des SCPI de l'onglet Data. */
export const SCPI_LOG = { firstRow: 5, lastRow: 88, dateCol: "B", incomeCols: ["C", "D", "E"], feesCol: "F" } as const;

export const LOAN_TABLE = { firstRow: 8, lastRow: 306, cols: { n: "B", date: "C", principal: "D", interest: "E", deferred: "F", insurance: "G", total: "H", remaining: "I" } } as const;

export const PE_FLOWS = { yearRow: 4, firstCol: 3, lastCol: 15, rows: { 5: "fees", 6: "call", 7: "call", 8: "call", 9: "call", 10: "call", 11: "call", 12: "call", 13: "call", 14: "call", 15: "distribution" } } as const;
