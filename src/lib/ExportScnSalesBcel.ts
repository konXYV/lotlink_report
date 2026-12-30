// lib/ExportScnSalesBcel.ts
// Export ຍອດຂາຍ SCN ຜ່ານ BCEL (BCEL_CR) — xlsx-js-style
import XLSXStyle, { type CellStyle, type WorkSheet } from "xlsx-js-style";

export interface ScnSalesBcelRow {
  DRAWID: string;
  TXN_DATE: string | null; // YYYY-MM-DD
  TT_TXN: number;
  AMOUNT: number;
}

export type ScnSalesMode = "draw" | "date";

export const fmtYmd = (s: string | null) =>
  s ? s.split("-").reverse().join("/") : "-";

export const sumSalesRows = (rows: ScnSalesBcelRow[]) => ({
  count: rows.reduce((s, r) => s + r.TT_TXN, 0),
  amount: rows.reduce((s, r) => s + r.AMOUNT, 0),
});

export function salesRangeText(mode: ScnSalesMode, from: string, to: string) {
  const f = (v: string) => (mode === "date" ? fmtYmd(v) : v);
  return `${mode === "date" ? "ວັນທີ" : "ງວດ"} ${from ? f(from) : "ເລີ່ມຕົ້ນ"} ຫາ ${to ? f(to) : "ລ່າສຸດ"}`;
}

export function exportScnSalesBcel(
  rows: ScnSalesBcelRow[],
  mode: ScnSalesMode,
  from: string,
  to: string,
): void {
  const thin = { style: "thin" as const, color: { rgb: "000000" } };
  const border = { left: thin, right: thin, top: thin, bottom: thin };
  const style = (
    opts: { bold?: boolean; fill?: string; num?: boolean; box?: boolean } = {},
  ): CellStyle => ({
    font: { name: "Phetsarath OT", sz: 12, bold: opts.bold },
    alignment: { horizontal: "center", vertical: "center" },
    ...(opts.fill && { fill: { patternType: "solid", fgColor: { rgb: opts.fill } } }),
    ...(opts.num && { numFmt: "#,##0.##" }),
    ...(opts.box !== false && { border }),
  });

  const ws: WorkSheet = {};
  const put = (r: number, c: number, v: string | number, s: CellStyle) => {
    ws[XLSXStyle.utils.encode_cell({ r, c })] = {
      v,
      t: typeof v === "number" ? "n" : "s",
      s,
    };
  };

  const byDraw = mode === "draw";
  const headers = ["ລ/ດ", "ວັນທີ", ...(byDraw ? ["ງວດ"] : []), "ຈຳນວນລາຍການ", "ຍອດຂາຍ (BCEL_CR)"];
  const lastCol = headers.length - 1;

  put(0, 0, "ຍອດຂາຍ SCN ຜ່ານ BCEL E-Commerce · ບັນຊີ 0101100200577", style({ bold: true, box: false }));
  put(1, 0, salesRangeText(mode, from, to), style({ box: false }));
  headers.forEach((h, c) => put(3, c, h, style({ bold: true, fill: "D9D9D9" })));

  let r = 4;
  rows.forEach((row, i) => {
    const cells = [i + 1, fmtYmd(row.TXN_DATE), ...(byDraw ? [row.DRAWID] : []), row.TT_TXN, row.AMOUNT];
    cells.forEach((v, c) => put(r, c, v, style({ num: c >= lastCol - 1 })));
    r++;
  });

  const { count, amount } = sumSalesRows(rows);
  const totalStyle = { bold: true, fill: "D9D9D9" };
  for (let c = 0; c < lastCol - 1; c++) put(r, c, c === 0 ? "ລວມ" : "", style(totalStyle));
  put(r, lastCol - 1, count, style({ ...totalStyle, num: true }));
  put(r, lastCol, amount, style({ ...totalStyle, num: true }));

  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
    { s: { r, c: 0 }, e: { r, c: lastCol - 2 } },
  ];
  ws["!cols"] = [
    { wch: 6 },
    { wch: 14 },
    ...(byDraw ? [{ wch: 14 }] : []),
    { wch: 18 },
    { wch: 24 },
  ];
  ws["!ref"] = XLSXStyle.utils.encode_range({ r: 0, c: 0 }, { r, c: lastCol });

  const wb = XLSXStyle.utils.book_new();
  XLSXStyle.utils.book_append_sheet(wb, ws, "ຍອດຂາຍ BCEL");
  XLSXStyle.writeFile(wb, `SCN_Sales_BCEL_${from || "start"}_to_${to || "latest"}.xlsx`);
}
