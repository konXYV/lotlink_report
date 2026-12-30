"use client";
import React, { useState } from "react";
import {
  RefreshCw,
  Search,
  AlertCircle,
  CalendarRange,
  Printer,
  X,
  Filter,
  FileSpreadsheet,
} from "lucide-react";
import {
  AMOUNT_COLS,
  exportScnWinMonthly,
  fmtDrawDate,
  sumMonthRows,
  type ScnWinMonthRow,
} from "@/lib/ExportScnWinMonthly";
import PageSkeleton from "@/components/PageSkeleton";

const fmt = (n: number) => (n === 0 ? "" : n.toLocaleString("en-US", { maximumFractionDigits: 0 }));

const PRINT_CSS = `
  @media print {
    @page { size: A4 landscape; margin: 10mm 8mm; }
    html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body * { visibility: hidden; }
    .print-area, .print-area * { visibility: visible; font-family: 'Phetsarath OT', 'Phetsarath', sans-serif !important; color: #000 !important; }
    .print-area { position: absolute; top: 0; left: 0; width: 100%; }
    .no-print { display: none !important; }
    .print-area .table-box { border: none !important; border-radius: 0 !important; overflow: visible !important; }
    .print-area table { width: 100% !important; border-collapse: collapse !important; }
    .print-area th, .print-area td { border: 1px solid #000 !important; font-size: 12px !important; padding: 3px 4px !important; background: #fff !important; }
    .print-area tr.spend-row td { background: #ffff00 !important; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
  }
`;

const TH =
  "px-2 py-2 text-center font-bold text-slate-700 whitespace-nowrap bg-gray-200 border border-black text-[11px]";
const TD =
  "px-2 py-1.5 text-right font-mono border border-black text-[11px] whitespace-nowrap";
const TDC =
  "px-2 py-1.5 text-center font-mono border border-black text-[11px] whitespace-nowrap";
const INPUT =
  "w-36 px-3 py-2 text-sm border border-black rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white";

export default function ScnWinMonthlyPage() {
  const [drawFrom, setDrawFrom] = useState("");
  const [drawTo, setDrawTo] = useState("");
  const [applied, setApplied] = useState({ from: "", to: "" });
  const [rows, setRows] = useState<ScnWinMonthRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const invalidRange = !!drawFrom && !!drawTo && Number(drawFrom) > Number(drawTo);
  const canSearch = !!(drawFrom || drawTo) && !invalidRange && !loading;

  const handleApply = async () => {
    if (!canSearch) return;
    setApplied({ from: drawFrom, to: drawTo });
    setHasSearched(true);
    setLoading(true);
    setError(null);
    setRows([]);
    try {
      const qs = new URLSearchParams({ view: "scn_win_monthly" });
      if (drawFrom) qs.set("draw_from", drawFrom);
      if (drawTo) qs.set("draw_to", drawTo);
      const res = await fetch(`/api/oracle?${qs}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "ດຶງຂໍ້ມູນລົ້ມເຫຼວ");
      setRows(Array.isArray(json.rows) ? json.rows : []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setDrawFrom("");
    setDrawTo("");
    setApplied({ from: "", to: "" });
    setRows([]);
    setError(null);
    setHasSearched(false);
  };

  const hasData = rows.length > 0;
  const { total, spend } = sumMonthRows(rows);

  const drawInput = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    placeholder: string,
  ) => (
    <div className="flex flex-col gap-1">
      <label className="text-xs text-slate-500 font-medium">{label}</label>
      <input
        type="text"
        inputMode="numeric"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
        onKeyDown={(e) => e.key === "Enter" && handleApply()}
        className={INPUT}
      />
    </div>
  );

  return (
    <>
      <style>{PRINT_CSS}</style>
      <div className="print-area flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center">
              <CalendarRange size={18} className="text-amber-600" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-slate-800">
                ສັງລວມຈ່າຍລາງວັນ SCN ຕາມງວດ
              </h1>
              <p className="text-xs text-slate-400">
                1 ງວດ ຕໍ່ 1 ແຖວ — ວັນທີ ແມ່ນວັນທີຂອງງວດ
              </p>
            </div>
          </div>
          {hasData && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => exportScnWinMonthly(rows, applied.from, applied.to)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition"
              >
                <FileSpreadsheet size={13} /> Export Excel
              </button>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-700 text-white hover:bg-slate-800 transition"
              >
                <Printer size={13} /> ພິມ A4
              </button>
            </div>
          )}
        </div>

        <div className="no-print bg-blue-50 border border-blue-200 rounded-xl p-4 flex flex-wrap items-end gap-3">
          <div className="flex items-center gap-1.5 text-blue-700 font-semibold text-sm w-full mb-1">
            <Filter size={14} /> ຕົວກອງຂໍ້ມູນ
          </div>
          {drawInput("ຈາກງວດ", drawFrom, setDrawFrom, "26208")}
          {drawInput("ຫາງວດ", drawTo, setDrawTo, "26223")}
          <button
            onClick={handleApply}
            disabled={!canSearch}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 transition"
          >
            {loading ? (
              <>
                <RefreshCw size={13} className="animate-spin" /> ກຳລັງໂຫຼດ...
              </>
            ) : (
              <>
                <Search size={13} /> ສະແດງຂໍ້ມູນ
              </>
            )}
          </button>
          {(drawFrom || drawTo || hasSearched) && (
            <button
              onClick={handleClear}
              className="flex items-center gap-1 px-3 py-2 text-xs rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition"
            >
              <X size={12} /> ລ້າງ
            </button>
          )}
          {invalidRange && (
            <span className="text-xs text-red-600 py-2">
              ຈາກງວດ ຕ້ອງບໍ່ໃຫຍ່ກວ່າ ຫາງວດ
            </span>
          )}
        </div>

        {error && (
          <div className="no-print flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        <div className="hidden print:block text-center">
          <div style={{ fontSize: "13px", fontWeight: "bold" }}>
            ສັງລວມຈ່າຍລາງວັນຫວຍ SCN ຕາມງວດ (BCEL-190)
          </div>
          <div style={{ fontSize: "11px" }}>
            ງວດ {applied.from || "ເລີ່ມຕົ້ນ"} ຫາ {applied.to || "ລ່າສຸດ"}
          </div>
        </div>

        <div className="table-box bg-white border border-black rounded-xl overflow-hidden">
          {loading ? (
            <PageSkeleton variant="flat" cols={9} rows={12} />
          ) : !hasData ? (
            <p className="py-20 text-center text-sm text-slate-400 no-print">
              {hasSearched
                ? error
                  ? "ດຶງຂໍ້ມູນລົ້ມເຫຼວ"
                  : "ບໍ່ມີຂໍ້ມູນໃນຊ່ວງງວດທີ່ເລືອກ"
                : "ໃສ່ເລກງວດ ແລ້ວກົດ ສະແດງຂໍ້ມູນ"}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr>
                    {["ລ/ດ", "ວັນທີ", "ງວດ", ...AMOUNT_COLS.map((c) => c.label)].map(
                      (h) => (
                        <th key={h} className={TH}>
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => (
                    <tr key={row.DRAWID} className="hover:bg-blue-50">
                      <td className={TDC}>{i + 1}</td>
                      <td className={TDC}>{fmtDrawDate(row.DRAW_DATE)}</td>
                      <td className={TDC + " text-blue-700 font-semibold"}>
                        {row.DRAWID}
                      </td>
                      {AMOUNT_COLS.map((c) => (
                        <td key={c.key} className={TD}>
                          {fmt(row[c.key])}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="font-bold">
                    <td className={TDC + " bg-gray-200"} colSpan={3}>
                      ລວມ
                    </td>
                    {AMOUNT_COLS.map((c) => (
                      <td key={c.key} className={TD + " bg-gray-200"}>
                        {fmt(total[c.key])}
                      </td>
                    ))}
                  </tr>
                  <tr className="spend-row font-bold">
                    <td
                      className="px-3 py-2 text-left border border-black text-[11px] bg-yellow-300"
                      colSpan={3}
                    >
                      ລວມລາຍຈ່າຍ
                    </td>
                    <td
                      className="px-3 py-2 text-right font-mono border border-black text-[11px] bg-yellow-300"
                      colSpan={AMOUNT_COLS.length}
                    >
                      {fmt(spend)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
