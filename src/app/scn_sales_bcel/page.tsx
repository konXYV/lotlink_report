"use client";
import React, { useState } from "react";
import {
  RefreshCw,
  Search,
  AlertCircle,
  Landmark,
  Printer,
  X,
  Filter,
  FileSpreadsheet,
} from "lucide-react";
import {
  exportScnSalesBcel,
  fmtYmd,
  salesRangeText,
  sumSalesRows,
  type ScnSalesBcelRow,
  type ScnSalesMode,
} from "@/lib/ExportScnSalesBcel";
import PageSkeleton from "@/components/PageSkeleton";

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

const PRINT_CSS = `
  @media print {
    @page { size: A4 portrait; margin: 10mm 8mm; }
    html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body * { visibility: hidden; }
    .print-area, .print-area * { visibility: visible; font-family: 'Phetsarath OT', 'Phetsarath', sans-serif !important; color: #000 !important; }
    .print-area { position: absolute; top: 0; left: 0; width: 100%; }
    .no-print { display: none !important; }
    .print-area .table-box { border: none !important; border-radius: 0 !important; overflow: visible !important; }
    .print-area table { width: 100% !important; border-collapse: collapse !important; }
    .print-area th, .print-area td { border: 1px solid #000 !important; font-size: 12px !important; padding: 3px 4px !important; background: #fff !important; }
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

const EMPTY = { from: "", to: "" };
const NO_DRAW = { count: 0, amount: 0 };

export default function ScnSalesBcelPage() {
  const [mode, setMode] = useState<ScnSalesMode>("draw");
  const [range, setRange] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);
  const [rows, setRows] = useState<ScnSalesBcelRow[]>([]);
  const [noDraw, setNoDraw] = useState(NO_DRAW);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const byDraw = mode === "draw";
  const { from, to } = range;
  const invalidRange =
    !!from && !!to && (byDraw ? Number(from) > Number(to) : from > to);
  const canSearch = !!(from || to) && !invalidRange && !loading;

  const reset = () => {
    setRange(EMPTY);
    setApplied(EMPTY);
    setRows([]);
    setNoDraw(NO_DRAW);
    setError(null);
    setHasSearched(false);
  };

  const switchMode = (m: ScnSalesMode) => {
    if (m === mode || loading) return;
    setMode(m);
    reset();
  };

  const handleApply = async () => {
    if (!canSearch) return;
    setApplied(range);
    setHasSearched(true);
    setLoading(true);
    setError(null);
    setRows([]);
    setNoDraw(NO_DRAW);
    try {
      const key = byDraw ? "draw" : "date";
      const qs = new URLSearchParams({ view: "scn_sales_bcel", mode });
      if (from) qs.set(`${key}_from`, from);
      if (to) qs.set(`${key}_to`, to);
      const res = await fetch(`/api/oracle?${qs}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "ດຶງຂໍ້ມູນລົ້ມເຫຼວ");
      setRows(Array.isArray(json.rows) ? json.rows : []);
      setNoDraw(json.noDraw ?? NO_DRAW);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const hasData = rows.length > 0;
  const total = sumSalesRows(rows);
  const headers = [
    "ລ/ດ",
    "ວັນທີ",
    ...(byDraw ? ["ງວດ"] : []),
    "ຈຳນວນລາຍການ",
    "ຍອດຂາຍ (BCEL_CR)",
  ];

  const rangeInput = (label: string, field: "from" | "to", placeholder: string) => (
    <div className="flex flex-col gap-1">
      <label className="text-xs text-slate-500 font-medium">{label}</label>
      <input
        type={byDraw ? "text" : "date"}
        inputMode={byDraw ? "numeric" : undefined}
        value={range[field]}
        placeholder={byDraw ? placeholder : undefined}
        onChange={(e) => {
          const v = byDraw ? e.target.value.replace(/\D/g, "") : e.target.value;
          setRange((r) => ({ ...r, [field]: v }));
        }}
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
              <Landmark size={18} className="text-amber-600" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-slate-800">
                ຍອດຂາຍ SCN ຜ່ານ BCEL (BCEL_CR)
              </h1>
              <p className="text-xs text-slate-400">
                ບັນຊີ 0101100200577 · BCEL_ECOM_SCN_EASY_SETTLE
              </p>
            </div>
          </div>
          {hasData && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => exportScnSalesBcel(rows, mode, applied.from, applied.to)}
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
          <div className="flex flex-wrap items-center justify-between gap-2 w-full mb-1">
            <div className="flex items-center gap-1.5 text-blue-700 font-semibold text-sm">
              <Filter size={14} /> ຕົວກອງຂໍ້ມູນ
            </div>
            <div className="flex gap-1">
              {(["draw", "date"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => switchMode(m)}
                  className={`px-3 py-1 text-xs rounded-lg border transition ${
                    mode === m
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "bg-white border-blue-200 text-blue-700"
                  }`}
                >
                  {m === "draw" ? "ຕາມງວດ" : "ຕາມວັນທີເງິນເຂົ້າ"}
                </button>
              ))}
            </div>
          </div>
          {rangeInput(byDraw ? "ຈາກງວດ" : "ຈາກວັນທີ", "from", "26208")}
          {rangeInput(byDraw ? "ຫາງວດ" : "ຫາວັນທີ", "to", "26223")}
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
          {(from || to || hasSearched) && (
            <button
              onClick={reset}
              disabled={loading}
              className="flex items-center gap-1 px-3 py-2 text-xs rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition"
            >
              <X size={12} /> ລ້າງ
            </button>
          )}
          {invalidRange && (
            <span className="text-xs text-red-600 py-2">
              ຄ່າເລີ່ມຕົ້ນ ຕ້ອງບໍ່ໃຫຍ່ກວ່າ ຄ່າສິ້ນສຸດ
            </span>
          )}
        </div>

        {error && (
          <div className="no-print flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {byDraw && noDraw.count > 0 && (
          <div className="no-print flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-800">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <p>
              ມີ {fmt(noDraw.count)} ລາຍການ (ລວມ {fmt(noDraw.amount)}, ນັບທຸກວັນທີ) ທີ່ບໍ່ມີເລກງວດ
              ຈຶ່ງບໍ່ຢູ່ໃນຕາຕະລາງນີ້ — ເບິ່ງໄດ້ໃນແບບ ຕາມວັນທີເງິນເຂົ້າ
            </p>
          </div>
        )}

        <div className="hidden print:block text-center">
          <div style={{ fontSize: "13px", fontWeight: "bold" }}>
            ຍອດຂາຍ SCN ຜ່ານ BCEL E-Commerce · ບັນຊີ 0101100200577
          </div>
          <div style={{ fontSize: "11px" }}>
            {salesRangeText(mode, applied.from, applied.to)}
          </div>
        </div>

        <div className="table-box bg-white border border-black rounded-xl overflow-hidden">
          {loading ? (
            <PageSkeleton variant="flat" cols={headers.length} rows={12} />
          ) : !hasData ? (
            <p className="py-20 text-center text-sm text-slate-400 no-print">
              {hasSearched
                ? error
                  ? "ດຶງຂໍ້ມູນລົ້ມເຫຼວ"
                  : "ບໍ່ມີຂໍ້ມູນໃນຊ່ວງທີ່ເລືອກ"
                : byDraw
                  ? "ໃສ່ເລກງວດ ແລ້ວກົດ ສະແດງຂໍ້ມູນ"
                  : "ເລືອກວັນທີ ແລ້ວກົດ ສະແດງຂໍ້ມູນ"}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr>
                    {headers.map((h) => (
                      <th key={h} className={TH}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => (
                    <tr key={`${row.DRAWID}-${row.TXN_DATE}`} className="hover:bg-blue-50">
                      <td className={TDC}>{i + 1}</td>
                      <td className={TDC}>{fmtYmd(row.TXN_DATE)}</td>
                      {byDraw && (
                        <td className={TDC + " text-blue-700 font-semibold"}>{row.DRAWID}</td>
                      )}
                      <td className={TD}>{fmt(row.TT_TXN)}</td>
                      <td className={TD}>{fmt(row.AMOUNT)}</td>
                    </tr>
                  ))}
                  <tr className="font-bold">
                    <td className={TDC + " bg-gray-200"} colSpan={headers.length - 2}>
                      ລວມ
                    </td>
                    <td className={TD + " bg-gray-200"}>{fmt(total.count)}</td>
                    <td className={TD + " bg-gray-200"}>{fmt(total.amount)}</td>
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
