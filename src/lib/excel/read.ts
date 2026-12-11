import ExcelJS from "exceljs";
import { toCents, toRatePpm } from "@/lib/finance/money";
import { DATA, LOAN_TABLE, PE_FLOWS, SCPI_LOG, SHEETS, STRUCTURE_CHECKS } from "./mapping";
import { snapshotSchema, type Snapshot } from "./snapshot";

export class WorkbookStructureError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Structure du classeur inattendue :\n- ${problems.join("\n- ")}`);
  }
}

type Raw = string | number | boolean | Date | null;

/** Valeur affichée d'une cellule : le résultat pour une formule, null si vide ou en erreur. */
function raw(cell: ExcelJS.Cell): Raw {
  const v = cell.value as unknown;
  if (v === null || v === undefined) return null;
  if (v instanceof Date || typeof v !== "object") return v as Raw;
  const o = v as { result?: unknown; richText?: { text: string }[]; text?: string; error?: string; formula?: string; sharedFormula?: string };
  if (o.richText) return o.richText.map((t) => t.text).join("");
  if ("result" in o || o.formula || o.sharedFormula) {
    const r = o.result;
    if (r === undefined || (typeof r === "object" && r !== null && !(r instanceof Date))) return null; // résultat absent ou #ERREUR
    return r as Raw;
  }
  if (o.text !== undefined) return o.text;
  return null;
}

const isFormula = (cell: ExcelJS.Cell) => {
  const v = cell.value as { formula?: string; sharedFormula?: string } | null;
  return !!v && typeof v === "object" && !!(v.formula || v.sharedFormula);
};

function num(cell: ExcelJS.Cell): number | null {
  const v = raw(cell);
  if (v === null || v === "") return null;
  if (typeof v === "number") return v;
  throw new Error(`${cell.worksheet.name}!${cell.address} : nombre attendu, trouvé « ${String(v)} »`);
}

const money = (cell: ExcelJS.Cell) => {
  const v = num(cell);
  return v === null ? null : toCents(v);
};

const text = (cell: ExcelJS.Cell) => {
  const v = raw(cell);
  return v === null || v === "" ? null : String(v).trim();
};

function date(cell: ExcelJS.Cell): string | null {
  const v = raw(cell);
  if (v === null || v === "") return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  throw new Error(`${cell.worksheet.name}!${cell.address} : date attendue, trouvé « ${String(v)} »`);
}

const slug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const colLetter = (index: number) => String.fromCharCode(64 + index);

export async function readWorkbook(buffer: ArrayBuffer | Buffer): Promise<Snapshot> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as ArrayBuffer);

  const problems: string[] = [];
  for (const name of Object.values(SHEETS)) if (!wb.getWorksheet(name)) problems.push(`onglet « ${name} » introuvable`);
  if (problems.length) throw new WorkbookStructureError(problems);

  const sheet = (name: string) => wb.getWorksheet(name)!;
  for (const { sheet: s, cell, expected } of STRUCTURE_CHECKS) {
    const found = text(sheet(s).getCell(cell));
    if (found !== expected) problems.push(`${s}!${cell} : attendu « ${expected} », trouvé « ${found ?? "vide"} »`);
  }
  if (problems.length) throw new WorkbookStructureError(problems);

  const data = sheet(SHEETS.data);
  const d = (addr: string) => data.getCell(addr);
  const situationCell = d(DATA.situationDate);

  const scpis = DATA.scpiRows.map((row) => {
    const c = (col: string) => data.getCell(`${col}${row}`);
    const name = text(c(DATA.scpiCols.name)) ?? `SCPI ligne ${row}`;
    return {
      key: slug(name),
      name,
      shares: num(c(DATA.scpiCols.shares)),
      loanAmount: money(c(DATA.scpiCols.loanAmount)),
      currentPrice: money(c(DATA.scpiCols.currentPrice)),
      priceSource: text(c(DATA.scpiCols.priceSource)),
      payout: text(c(DATA.scpiCols.payout)),
    };
  });

  const log = sheet(SHEETS.scpi);
  const scpiLog = [];
  for (let row = SCPI_LOG.firstRow; row <= SCPI_LOG.lastRow; row++) {
    const month = date(log.getCell(`${SCPI_LOG.dateCol}${row}`));
    if (!month) continue;
    const income: Record<string, number | null> = {};
    SCPI_LOG.incomeCols.forEach((col, i) => (income[scpis[i].key] = money(log.getCell(`${col}${row}`))));
    scpiLog.push({ month: month.slice(0, 7), income, fees: money(log.getCell(`${SCPI_LOG.feesCol}${row}`)) });
  }

  const credit = sheet(SHEETS.loan);
  const schedule = [];
  for (let row = LOAN_TABLE.firstRow; row <= LOAN_TABLE.lastRow; row++) {
    const c = (col: string) => credit.getCell(`${col}${row}`);
    const n = num(c(LOAN_TABLE.cols.n));
    if (n === null) continue;
    schedule.push({
      n,
      date: date(c(LOAN_TABLE.cols.date))!,
      principal: money(c(LOAN_TABLE.cols.principal)) ?? 0,
      interest: money(c(LOAN_TABLE.cols.interest)) ?? 0,
      deferredInterest: money(c(LOAN_TABLE.cols.deferred)) ?? 0,
      insurance: money(c(LOAN_TABLE.cols.insurance)) ?? 0,
      total: money(c(LOAN_TABLE.cols.total)) ?? 0,
      remaining: money(c(LOAN_TABLE.cols.remaining)) ?? 0,
    });
  }

  const pe = sheet(SHEETS.pe);
  const flows = [];
  for (let col = PE_FLOWS.firstCol; col <= PE_FLOWS.lastCol; col++) {
    const year = num(pe.getCell(`${colLetter(col)}${PE_FLOWS.yearRow}`));
    if (year === null) continue;
    for (const [row, kind] of Object.entries(PE_FLOWS.rows)) {
      const amount = money(pe.getCell(`${colLetter(col)}${row}`));
      if (amount !== null && amount !== 0) flows.push({ year, kind, row: Number(row), amount });
    }
  }

  const rate = num(d(DATA.loan.rate));
  const snapshot = {
    situationDate: isFormula(situationCell) ? null : date(situationCell),
    controlFrom: date(d(DATA.controlFrom)),
    scpis,
    scpiLog,
    loan: {
      bank: text(d(DATA.loan.bank)),
      contract: text(d(DATA.loan.contract)),
      principal: money(d(DATA.loan.principal)) ?? 0,
      annualRatePpm: rate === null ? 0 : toRatePpm(rate),
      payment: money(d(DATA.loan.payment)) ?? 0,
      insurance: money(d(DATA.loan.insurance)) ?? 0,
      termsLabel: text(d(DATA.loan.terms)),
      schedule,
    },
    privateEquity: {
      fund: text(d(DATA.pe.fund)),
      engagement: money(d(DATA.pe.engagement)),
      shareClass: text(d(DATA.pe.shareClass)),
      navDate: date(d(DATA.pe.navDate)),
      calledPerShareAtNav: money(d(DATA.pe.calledPerShareAtNav)),
      navs: DATA.pe.navRows.map((row) => {
        const nav = num(data.getCell(`${DATA.pe.navCols.nav}${row}`));
        return {
          shareClass: text(data.getCell(`${DATA.pe.navCols.shareClass}${row}`)) ?? "",
          isin: text(data.getCell(`${DATA.pe.navCols.isin}${row}`)),
          navPerShareMicro: nav === null ? null : Math.round(nav * 1e6),
        };
      }),
      flows,
    },
  };
  return snapshotSchema.parse(snapshot);
}
