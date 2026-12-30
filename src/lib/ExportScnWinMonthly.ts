// lib/ExportScnWinMonthly.ts
// Export ສັງລວມຈ່າຍລາງວັນ SCN ຕາມງວດ (ຕາຕະລາງດຽວ) — xlsx-js-style
import XLSXStyle, { type CellStyle, type WorkSheet } from "xlsx-js-style";

export interface ScnWinMonthRow {
  DRAWID: string;
  DRAW_DATE: string | null; // YYYY-MM-DD ວັນທີຂອງງວດ
  PRIZE: number;
  BONUS: number;
  FEE_PRIZE: number;
  FEE_BONUS: number;
  BANK_FEE: number;
  TAX5: number;
}

export const AMOUNT_COLS = [
  { key: "PRIZE", label: "ລາງວັນຕົວຕົງ" },
  { key: "BONUS", label: "ລາງວັນໂບນັດ" },
  { key: "FEE_PRIZE", label: "ຄ່າທຳນຽມຕົວຕົງ" },
  { key: "FEE_BONUS", label: "ຄ່າທຳນຽມໂບນັດ" },
  { key: "BANK_FEE", label: "ຄ່າທຳນຽມ ທ/ຄ" },
  { key: "TAX5", label: "ອາກອນ5%" },
] as const;

export type AmountKey = (typeof AMOUNT_COLS)[number]["key"];

export const fmtDrawDate = (s: string | null) =>
  s ? s.split("-").reverse().join("/") : "-";

export function sumMonthRows(rows: ScnWinMonthRow[]) {
  const total = Object.fromEntries(
    AMOUNT_COLS.map((c) => [c.key, rows.reduce((s, r) => s + r[c.key], 0)]),
  ) as Record<AmountKey, number>;
  // ລວມລາຍຈ່າຍ ບໍ່ນັບອາກອນ5% (ຄືກັນກັບໜ້າ scn_win_summary)
  const spend =
    total.PRIZE +
    total.BONUS +
    total.FEE_PRIZE +
    total.FEE_BONUS +
    total.BANK_FEE;
  return { total, spend };
}

export function exportScnWinMonthly(
  rows: ScnWinMonthRow[],
  drawFrom: string,
  drawTo: string,
): void {
  const thin = { style: "thin" as const, color: { rgb: "000000" } };
  const border = { left: thin, right: thin, top: thin, bottom: thin };
  const style = (
    opts: { bold?: boolean; fill?: string; num?: boolean; box?: boolean } = {},
  ): CellStyle => ({
    font: { name: "Phetsarath OT", sz: 12, bold: opts.bold },
    alignment: { horizontal: "center", vertical: "center" },
    ...(opts.fill && {
      fill: { patternType: "solid", fgColor: { rgb: opts.fill } },
    }),
    ...(opts.num && { numFmt: "#,##0" }),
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

  const lastCol = 2 + AMOUNT_COLS.length;
  const range = `ງວດ ${drawFrom || "ເລີ່ມຕົ້ນ"} ຫາ ${drawTo || "ລ່າສຸດ"}`;
  put(0, 0, "ສັງລວມຈ່າຍລາງວັນຫວຍ SCN ຕາມງວດ (BCEL-190)", style({ bold: true, box: false }));
  put(1, 0, range, style({ box: false }));

  ["ລ/ດ", "ວັນທີ", "ງວດ", ...AMOUNT_COLS.map((c) => c.label)].forEach((h, c) =>
    put(3, c, h, style({ bold: true, fill: "D9D9D9" })),
  );

  let r = 4;
  rows.forEach((row, i) => {
    put(r, 0, i + 1, style());
    put(r, 1, fmtDrawDate(row.DRAW_DATE), style());
    put(r, 2, row.DRAWID, style());
    AMOUNT_COLS.forEach((c, j) => put(r, 3 + j, row[c.key], style({ num: true })));
    r++;
  });

  const { total, spend } = sumMonthRows(rows);
  const totalStyle = { bold: true, fill: "D9D9D9" };
  put(r, 0, "ລວມ", style(totalStyle));
  put(r, 1, "", style(totalStyle));
  put(r, 2, "", style(totalStyle));
  AMOUNT_COLS.forEach((c, j) =>
    put(r, 3 + j, total[c.key], style({ ...totalStyle, num: true })),
  );

  const spendRow = r + 1;
  const spendStyle = { bold: true, fill: "FFFF00" };
  for (let c = 0; c <= lastCol; c++) put(spendRow, c, "", style(spendStyle));
  put(spendRow, 0, "ລວມລາຍຈ່າຍ", style(spendStyle));
  put(spendRow, 3, spend, style({ ...spendStyle, num: true }));

  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
    { s: { r, c: 0 }, e: { r, c: 2 } },
    { s: { r: spendRow, c: 0 }, e: { r: spendRow, c: 2 } },
    { s: { r: spendRow, c: 3 }, e: { r: spendRow, c: lastCol } },
  ];
  ws["!cols"] = [
    { wch: 6 },
    { wch: 12 },
    { wch: 18 },
    ...AMOUNT_COLS.map(() => ({ wch: 18 })),
  ];
  ws["!ref"] = XLSXStyle.utils.encode_range(
    { r: 0, c: 0 },
    { r: spendRow, c: lastCol },
  );

  const wb = XLSXStyle.utils.book_new();
  XLSXStyle.utils.book_append_sheet(wb, ws, "ສັງລວມຕາມງວດ");
  XLSXStyle.writeFile(
    wb,
    `SCN_Win_By_Draw_${drawFrom || "start"}_to_${drawTo || "latest"}.xlsx`,
  );
}
