"use client";

import { useMemo, useState } from "react";
import * as XLSX from "xlsx";

/**
 * ໜ້າສະແດງ "ລາຍງານສະຫຼຸບ ຍອດຂາຍຖອນ ຜ່ານ APP SOKXAY ທີ່ ງຳລະຜ່ານ LDB"
 * ບັນຊີທີ່ໃຊ້ຮັບເງິນ: LAK1354902360020 (ຄົງທີ່)
 *
 * ດຶງຂໍ້ມູນຈາກ /api/oracle?view=ldb_bank_DEPOSIT ເຊິ່ງແມ່ນຜົນຂອງ SQL:
 *   DRAWID, A_YODKHAI, DISCUSPOINT, REFUND_AMOUNT, AFTERDISCOUNT,
 *   FEE_ONE_PERCENT, AFTER_DISCUS_ALL, REAL_STMT, DIFF
 *
 * ວາງໄຟລ໌ນີ້ໄວ້ເຊັ່ນ: app/reports/ldb-bank-deposit/page.tsx
 * ຕ້ອງຕິດຕັ້ງ library ກ່ອນ:  npm install xlsx
 */

// ---------- Types ----------

interface LdbRow {
  DRAWID: string;
  A_YODKHAI: number | null; // A
  DISCUSPOINT: number | null; // B
  REFUND_AMOUNT: number | null; // C
  AFTERDISCOUNT: number | null; // D = A-B
  FEE_ONE_PERCENT: number | null; // E = (D-C)*1%
  AFTER_DISCUS_ALL: number | null; // F = D-E
  REAL_STMT: number | null; // ຍອດເງິນເຂົ້າ ບ/ຊ (G)
  DIFF: number | null; // ຄວາມແຕກຕ່າງ / ກວດສອບ
}

interface Totals {
  A_YODKHAI: number;
  DISCUSPOINT: number;
  REFUND_AMOUNT: number;
  AFTERDISCOUNT: number;
  FEE_ONE_PERCENT: number;
  AFTER_DISCUS_ALL: number;
  REAL_STMT: number;
  DIFF: number;
}

// ບັນຊີທະນາຄານທີ່ໃຊ້ຮັບເງິນສຳລັບລາຍງານນີ້ (ຄົງທີ່ ບໍ່ໃຫ້ເລືອກ)
const TARGET_ACCOUNT = "0302000010005944";

const REPORT_TITLE = "ລາຍງານສົມທຽບ ຍອດຂາຍຫວຍ ຜ່ານ APP SOKXAY ທີຊຳລະຜ່ານ LDB ປະຈຳເດືອນ";

// ---------- Helpers ----------

const n = (v: number | null | undefined) => (typeof v === "number" ? v : 0);

const fmtNumber = (v: number | null | undefined) => {
  const val = n(v);
  const formatted = Math.abs(val).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return val < 0 ? `(${formatted})` : formatted;
};

function computeTotals(rows: LdbRow[]): Totals {
  return rows.reduce<Totals>(
    (acc, r) => {
      acc.A_YODKHAI += n(r.A_YODKHAI);
      acc.DISCUSPOINT += n(r.DISCUSPOINT);
      acc.REFUND_AMOUNT += n(r.REFUND_AMOUNT);
      acc.AFTERDISCOUNT += n(r.AFTERDISCOUNT);
      acc.FEE_ONE_PERCENT += n(r.FEE_ONE_PERCENT);
      acc.AFTER_DISCUS_ALL += n(r.AFTER_DISCUS_ALL);
      acc.REAL_STMT += n(r.REAL_STMT);
      acc.DIFF += n(r.DIFF);
      return acc;
    },
    {
      A_YODKHAI: 0,
      DISCUSPOINT: 0,
      REFUND_AMOUNT: 0,
      AFTERDISCOUNT: 0,
      FEE_ONE_PERCENT: 0,
      AFTER_DISCUS_ALL: 0,
      REAL_STMT: 0,
      DIFF: 0,
    },
  );
}

// ---------- Excel export ----------

function exportToXlsx(rows: LdbRow[], totals: Totals) {
  const aoa: (string | number)[][] = [];

  aoa.push([REPORT_TITLE]);
  aoa.push([]);

  aoa.push([
    "ງວດ",
    "ຍອດຂາຍຄືນ ງຳລະຜ່ານ LDB",
    "",
    "",
    "ຍອດເງິນຕັ້ງຕົ້ນ ກ່ອນລົບ ແລະ ເງິນຄືນ (D=A-B)",
    "ຄ່າທຳນຽම 1% (E=(D-C)*1%)",
    "ຍອດເງິນຕັ້ງຕົ້ນ ຄ່າທຳນຽມ (F=D-E)",
    `ຍອດເງິນເຂົ້າ ບ/ຊ ${TARGET_ACCOUNT}`,
    "ຄວາມແຕກຕ່າງ (ກວດສອບ)",
  ]);

  aoa.push([
    "",
    "ຍອດຂາຍໃບລະບິບ (A)",
    "ສ່ວນລົບ (B)",
    "Refund ເງິນຄືນ ລ/ຄ ຊື້ບໍ່ສຳເລັດ (C)",
    "",
    "",
    "",
    "",
    "",
  ]);

  for (const r of rows) {
    aoa.push([
      r.DRAWID ?? "",
      n(r.A_YODKHAI),
      n(r.DISCUSPOINT),
      n(r.REFUND_AMOUNT),
      n(r.AFTERDISCOUNT),
      n(r.FEE_ONE_PERCENT),
      n(r.AFTER_DISCUS_ALL),
      n(r.REAL_STMT),
      n(r.DIFF),
    ]);
  }

  aoa.push([
    "ລວມຍອດ",
    totals.A_YODKHAI,
    totals.DISCUSPOINT,
    totals.REFUND_AMOUNT,
    totals.AFTERDISCOUNT,
    totals.FEE_ONE_PERCENT,
    totals.AFTER_DISCUS_ALL,
    totals.REAL_STMT,
    totals.DIFF,
  ]);

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } }, // title
    { s: { r: 2, c: 0 }, e: { r: 3, c: 0 } }, // ງວດ
    { s: { r: 2, c: 1 }, e: { r: 2, c: 3 } }, // ຍອດຂາຍຄືນ group
    { s: { r: 2, c: 4 }, e: { r: 3, c: 4 } },
    { s: { r: 2, c: 5 }, e: { r: 3, c: 5 } },
    { s: { r: 2, c: 6 }, e: { r: 3, c: 6 } },
    { s: { r: 2, c: 7 }, e: { r: 3, c: 7 } },
    { s: { r: 2, c: 8 }, e: { r: 3, c: 8 } },
  ];

  ws["!cols"] = [
    { wch: 10 },
    { wch: 18 },
    { wch: 14 },
    { wch: 16 },
    { wch: 18 },
    { wch: 16 },
    { wch: 18 },
    { wch: 18 },
    { wch: 14 },
  ];

  const numFmt = "#,##0.00;(#,##0.00)";
  const range = XLSX.utils.decode_range(ws["!ref"] as string);
  for (let R = 4; R <= range.e.r; R++) {
    for (let C = 1; C <= 8; C++) {
      const addr = XLSX.utils.encode_cell({ r: R, c: C });
      if (ws[addr]) ws[addr].z = numFmt;
    }
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "LDB Summary");

  const today = new Date();
  const fname = `ldb_bank_deposit_summary_${today.getFullYear()}${String(
    today.getMonth() + 1,
  ).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}.xlsx`;

  XLSX.writeFile(wb, fname);
}

// ---------- Component ----------

export default function LdbBankDepositReportPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<LdbRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totals = useMemo(() => computeTotals(rows), [rows]);

  const fetchData = async (fromDrawId: string, toDrawId: string) => {
    if (!fromDrawId || !toDrawId) {
      setError("ກະລຸນາລະບຸງວດເລີ່ມຕົ້ນ ແລະ ງວດສິ້ນສຸດ");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        view: "ldb_bank_DEPOSIT",
        fromDrawId,
        toDrawId,
      });
      const res = await fetch(`/api/oracle?${qs}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "ດຶງຂໍ້ມູນລົ້ມເຫຼວ");
      setRows(Array.isArray(json.data) ? json.data : []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="mx-auto max-w-[1400px]">
        <h1 className="mb-4 text-center text-xl font-bold text-gray-900 md:text-2xl">
          {REPORT_TITLE}
        </h1>

        {/* Controls */}
        <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border bg-white p-4 shadow-sm">
          <div className="flex flex-col">
            <label className="mb-1 text-sm text-gray-600">ງວດເລີ່ມຕົ້ນ</label>
            <input
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded border border-gray-300 px-3 py-1.5 text-sm"
              placeholder="ງວດ ຫຼື ວັນທີ ເລີ່ມຕົ້ນ"
            />
          </div>
          <div className="flex flex-col">
            <label className="mb-1 text-sm text-gray-600">ງວດສິ້ນສຸດ</label>
            <input
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded border border-gray-300 px-3 py-1.5 text-sm"
              placeholder="ງວດ ຫຼື ວັນທີ ສິ້ນສຸດ"
            />
          </div>
          <button
            onClick={() => fetchData(from, to)}
            disabled={loading}
            className="rounded bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "ກຳລັງດຶງຂໍ້ມູນ..." : "ຄົ້ນຫາ"}
          </button>
          <button
            onClick={() => exportToXlsx(rows, totals)}
            disabled={rows.length === 0}
            className="ml-auto rounded bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            ດາວໂຫລດ Excel (.xlsx)
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto rounded-lg border bg-white shadow-sm">
          <table className="w-full min-w-[1100px] border-collapse text-sm">
            <thead>
              <tr className="bg-orange-50 text-center">
                <th rowSpan={2} className="border px-2 py-2">
                  ງວດ
                </th>
                <th colSpan={3} className="border px-2 py-2">
                  ຍອດຂາຍຄືນ ງຳລະຜ່ານ LDB
                </th>
                <th rowSpan={2} className="border px-2 py-2">
                  ຍອດເງິນຫຼັງຫັກ
                  <br />
                  ສ່ວນຫຼຸດ ແລະ ເງິນເກີນ
                </th>
                <th rowSpan={2} className="border px-2 py-2 bg-orange-100">
                  ຄ່າທຳນຽມ
                  <br />
                  1%
                </th>
                <th rowSpan={2} className="border px-2 py-2">
                  ຍອດເງິນຫັກ
                  <br />
                  ຄ່າທຳນຽມ
                </th>
                <th rowSpan={2} className="border px-2 py-2 bg-purple-50">
                  ຍອດເງິນເຂົ້າ ບ/ຊ
                  <br />
                  {TARGET_ACCOUNT}
                </th>
                <th rowSpan={2} className="border px-2 py-2">
                  ໜີ້ຄ້າງຮັບ
                  <br />
                  ຈາກທະນາຄານ
                </th>
              </tr>

              <tr className="bg-orange-50 text-center italic">
                <th className="border px-2 py-1 font-normal">ຍອດຂາຍໃນລະບົບ</th>
                <th className="border px-2 py-1 font-normal">ສ່ວນຫລຸດ</th>
                <th className="border px-2 py-1 font-normal">
                  ເງີນຄືນ ລ/ຄ ລີຝັນ
                </th>
              </tr>
              <tr className="bg-orange-50 text-center italic">
                <th className="border px-2 py-1 font-normal"></th>
                <th className="border px-2 py-1 font-normal">A</th>
                <th className="border px-2 py-1 font-normal">B</th>
                <th className="border px-2 py-1 font-normal">C</th>
                <th className="border px-2 py-1 font-normal">D=A-B</th>
                <th className="border px-2 py-1 font-normal">E=(D-C)×1%</th>
                <th className="border px-2 py-1 font-normal">F=D-E</th>
                <th className="border px-2 py-1 font-normal">G</th>
                <th className="border px-2 py-1 font-normal">H=G-D</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && !loading && (
                <tr>
                  <td
                    colSpan={9}
                    className="border px-2 py-6 text-center text-gray-400"
                  >
                    ບໍ່ມີຂໍ້ມູນ — ກົດ &quot;ຄົ້ນຫາ&quot; ເພື່ອດຶງຂໍ້ມູນ
                  </td>
                </tr>
              )}
              {rows.map((r, idx) => (
                <tr
                  key={`${r.DRAWID}-${idx}`}
                  className="text-right hover:bg-gray-50"
                >
                  <td className="border px-2 py-1 text-center">{r.DRAWID}</td>
                  <td className="border px-2 py-1 font-semibold">
                    {fmtNumber(r.A_YODKHAI)}
                  </td>
                  <td className="border px-2 py-1">
                    {fmtNumber(r.DISCUSPOINT)}
                  </td>
                  <td className="border px-2 py-1">
                    {fmtNumber(r.REFUND_AMOUNT)}
                  </td>
                  <td className="border px-2 py-1">
                    {fmtNumber(r.AFTERDISCOUNT)}
                  </td>
                  <td className="border px-2 py-1 bg-orange-50/50">
                    {fmtNumber(r.FEE_ONE_PERCENT)}
                  </td>
                  <td className="border px-2 py-1">
                    {fmtNumber(r.AFTER_DISCUS_ALL)}
                  </td>
                  <td className="border px-2 py-1 bg-purple-50/50">
                    {fmtNumber(r.REAL_STMT)}
                  </td>
                  <td
                    className={`border px-2 py-1 ${
                      n(r.DIFF) !== 0
                        ? "font-bold text-red-600"
                        : "text-gray-500"
                    }`}
                  >
                    {fmtNumber(r.DIFF)}
                  </td>
                </tr>
              ))}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr className="bg-blue-50 text-right font-bold">
                  <td className="border px-2 py-2 text-center">ລວມຍອດ</td>
                  <td className="border px-2 py-2">
                    {fmtNumber(totals.A_YODKHAI)}
                  </td>
                  <td className="border px-2 py-2">
                    {fmtNumber(totals.DISCUSPOINT)}
                  </td>
                  <td className="border px-2 py-2">
                    {fmtNumber(totals.REFUND_AMOUNT)}
                  </td>
                  <td className="border px-2 py-2">
                    {fmtNumber(totals.AFTERDISCOUNT)}
                  </td>
                  <td className="border px-2 py-2 bg-orange-100">
                    {fmtNumber(totals.FEE_ONE_PERCENT)}
                  </td>
                  <td className="border px-2 py-2">
                    {fmtNumber(totals.AFTER_DISCUS_ALL)}
                  </td>
                  <td className="border px-2 py-2 bg-purple-100">
                    {fmtNumber(totals.REAL_STMT)}
                  </td>
                  <td
                    className={`border px-2 py-2 ${
                      n(totals.DIFF) !== 0 ? "text-red-600" : ""
                    }`}
                  >
                    {fmtNumber(totals.DIFF)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <p className="mt-3 text-xs text-gray-500">
          ໝາຍເຫດ: ຄ່າທຳນຽມ 1% ຄິດຄຳນວນຈາກ (ຍອດເງິນຕັ້ງຕົ້ນ ກ່ອນລົບ − Refund) ×
          1%. ຖ້າຄໍລໍາ &quot;ຄວາມແຕກຕ່າງ&quot; ບໍ່ເທົ່າກັບ 0
          ໝາຍຄວາມວ່າຂໍ້ມູນລະຫວ່າງລາຍງານ ແລະ ລາຍການທະນາຄານບໍ່ສອດຄ່ອງກັນ.
        </p>
      </div>
    </div>
  );
}
