// Classeur FICTIF qui reproduit la structure du classeur de suivi (libellés et emplacements), avec des chiffres inventés.
import ExcelJS from "exceljs";
import { buildSchedule } from "@/lib/finance/loan";
import { DATA, LOAN_TABLE, SCPI_LOG, SHEETS, STRUCTURE_CHECKS } from "@/lib/excel/mapping";

export const FAKE_LOAN = { principal: 10_000_000, annualRate: 36_000, months: 24, deferralMonths: 2, firstDueDate: "2024-02-05" };

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);

export async function fakeWorkbook(tweak?: (wb: ExcelJS.Workbook) => void): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheets = Object.fromEntries(Object.values(SHEETS).map((n) => [n, wb.addWorksheet(n)]));
  for (const { sheet, cell, expected } of STRUCTURE_CHECKS) sheets[sheet].getCell(cell).value = expected;

  const data = sheets[SHEETS.data];
  data.getCell(DATA.situationDate).value = { formula: "TODAY()", result: utc("2024-06-15") };
  data.getCell(DATA.controlFrom).value = utc("2024-01-01");
  const scpis: [string, number, number, number, string, string][] = [
    ["Alpha Pierre", 10, 10000, 1010.5, "Prix de souscription au 01/01/2024", "Mensuel"],
    ["Bêta Rendement", 20, 4000, 150, "Marché secondaire, confrontation de mars", "Trimestriel"],
    ["Gamma Europe", 5, 1000, 180, "Valeur de retrait", "Trimestriel"],
  ];
  DATA.scpiRows.forEach((row, i) => {
    const [name, shares, loan, price, source, payout] = scpis[i];
    const c = DATA.scpiCols;
    data.getCell(`${c.name}${row}`).value = name;
    data.getCell(`${c.shares}${row}`).value = shares;
    data.getCell(`${c.loanAmount}${row}`).value = loan;
    data.getCell(`${c.currentPrice}${row}`).value = { formula: "1+1", result: price };
    data.getCell(`${c.priceSource}${row}`).value = { richText: [{ text: source }] };
    data.getCell(`${c.payout}${row}`).value = payout;
  });
  data.getCell(DATA.pe.fund).value = "Fonds Exemple";
  data.getCell(DATA.pe.engagement).value = 10000;
  data.getCell(DATA.pe.shareClass).value = "A1";
  data.getCell(DATA.pe.navDate).value = utc("2024-03-31");
  data.getCell(DATA.pe.calledPerShareAtNav).value = 40;
  DATA.pe.navRows.forEach((row, i) => {
    data.getCell(`${DATA.pe.navCols.shareClass}${row}`).value = `A${i + 1}`;
    data.getCell(`${DATA.pe.navCols.isin}${row}`).value = `XX00000000${i}`;
    data.getCell(`${DATA.pe.navCols.nav}${row}`).value = i === 0 ? 95.123456 : null;
  });
  data.getCell(DATA.loan.bank).value = "Banque Exemple";
  data.getCell(DATA.loan.contract).value = "REF-FICTIVE";
  data.getCell(DATA.loan.principal).value = 100000;
  data.getCell(DATA.loan.rate).value = 0.036;
  const lines = buildSchedule(FAKE_LOAN);
  data.getCell(DATA.loan.payment).value = lines[5].total / 100;
  data.getCell(DATA.loan.insurance).value = 0;

  const log = sheets[SHEETS.scpi];
  ["2024-01-01", "2024-02-01", "2024-03-01", "2024-04-01"].forEach((d, i) => {
    const row = SCPI_LOG.firstRow + i;
    log.getCell(`${SCPI_LOG.dateCol}${row}`).value = utc(d);
    log.getCell(`C${row}`).value = 42.5; // mensuelle
    if (i === 3) log.getCell(`D${row}`).value = 60; // trimestrielle
    log.getCell(`${SCPI_LOG.feesCol}${row}`).value = i === 0 ? -10 : null;
  });

  const credit = sheets[SHEETS.loan];
  lines.forEach((l, i) => {
    const row = LOAN_TABLE.firstRow + i;
    const c = LOAN_TABLE.cols;
    credit.getCell(`${c.n}${row}`).value = l.n;
    credit.getCell(`${c.date}${row}`).value = utc(l.date);
    credit.getCell(`${c.principal}${row}`).value = l.principal / 100;
    credit.getCell(`${c.interest}${row}`).value = l.interest / 100;
    credit.getCell(`${c.deferred}${row}`).value = l.deferredInterest / 100;
    credit.getCell(`${c.insurance}${row}`).value = 0;
    credit.getCell(`${c.total}${row}`).value = l.total / 100;
    credit.getCell(`${c.remaining}${row}`).value = l.remaining / 100;
  });

  const pe = sheets[SHEETS.pe];
  pe.getCell("C4").value = 2024;
  pe.getCell("D4").value = 2025;
  pe.getCell("C5").value = { formula: "-(Engagement_PE*5%)", result: -500 };
  pe.getCell("C6").value = -3000;
  pe.getCell("D6").value = -1000;
  pe.getCell("D15").value = 0; // un zéro n'est pas un flux

  tweak?.(wb);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
