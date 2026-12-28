"use client";
// ─── Filter ເລືອກເລກບັນຊີ (CL) — ເລືອກໄດ້ຫຼາຍບັນຊີ · ບໍ່ເລືອກ = ທຸກບັນຊີ ───────────────────
// ໃຊ້ຮ່ວມກັນ: ໜ້າຍອດຍົກມາ (CL_balance_report) ແລະ ໜ້າສະເຕັດເມັ້ນລາຍວັນ (CL_stmt_daily_report)
// ໂຫຼດລາຍການບັນຊີຈາກ /api/oracle/CL_accts (ຄັ້ງດຽວ) + ລວມບັນຊີທີ່ມີໃນຂໍ້ມູນ (extra) ແຕ່ບໍ່ຢູ່ໃນ CL_BANK_ACCT
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";

export interface AcctOption {
  BANK_ACCT: string;
  BANK_ACCT_NAME?: string | null;
  BANK_ID?: string | null;
  CURENCY?: string | null;
}

// cache ລະດັບ module — ບໍ່ໂຫຼດຊ້ຳເມື່ອສະຫຼັບໜ້າ
let acctCache: AcctOption[] | null = null;

const ACCENT = {
  emerald: { ring: "focus:ring-emerald-500", chk: "accent-emerald-600", hi: "bg-emerald-50", chip: "bg-emerald-600", txt: "text-emerald-700" },
  lime: { ring: "focus:ring-lime-500", chk: "accent-lime-600", hi: "bg-lime-50", chip: "bg-lime-600", txt: "text-lime-700" },
} as const;

interface Props {
  value: string[];
  onChange: (v: string[]) => void;
  /** ບັນຊີເພີ່ມເຕີມ (ຈາກຂໍ້ມູນທີ່ດຶງມາ) ທີ່ອາດບໍ່ຢູ່ໃນ CL_BANK_ACCT */
  extra?: AcctOption[];
  accent?: keyof typeof ACCENT;
}

export default function ClAcctFilter({ value, onChange, extra = [], accent = "emerald" }: Props) {
  const c = ACCENT[accent];
  const [list, setList] = useState<AcctOption[]>(acctCache ?? []);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (acctCache) return;
    let alive = true;
    fetch("/api/oracle/CL_accts")
      .then((r) => r.json())
      .then((j) => {
        if (!alive || !Array.isArray(j.accts)) return;
        acctCache = j.accts;
        setList(j.accts);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);

  const options = useMemo(() => {
    const m = new Map<string, AcctOption>();
    for (const a of list) m.set(a.BANK_ACCT, a);
    for (const a of extra) if (a.BANK_ACCT && !m.has(a.BANK_ACCT)) m.set(a.BANK_ACCT, a);
    return [...m.values()].sort(
      (a, b) => (a.CURENCY ?? "~").localeCompare(b.CURENCY ?? "~") || a.BANK_ACCT.localeCompare(b.BANK_ACCT),
    );
  }, [list, extra]);

  const sel = useMemo(() => new Set(value), [value]);
  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    if (!k) return options;
    return options.filter((o) =>
      [o.BANK_ACCT, o.BANK_ACCT_NAME, o.BANK_ID, o.CURENCY].some((s) => (s ?? "").toLowerCase().includes(k)),
    );
  }, [options, q]);

  const toggle = (a: string) => onChange(sel.has(a) ? value.filter((x) => x !== a) : [...value, a]);
  const allShownSelected = shown.length > 0 && shown.every((o) => sel.has(o.BANK_ACCT));
  const toggleShown = () => {
    if (allShownSelected) onChange(value.filter((a) => !shown.some((o) => o.BANK_ACCT === a)));
    else onChange([...new Set([...value, ...shown.map((o) => o.BANK_ACCT)])]);
  };

  const label =
    value.length === 0 ? "ທຸກບັນຊີ" : value.length === 1 ? value[0] : `ເລືອກແລ້ວ ${value.length} ບັນຊີ`;

  return (
    <div className="flex flex-col gap-1 relative" ref={box}>
      <label className="text-xs text-slate-500 font-medium">ເລກບັນຊີ</label>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`min-w-[200px] flex items-center justify-between gap-2 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 ${c.ring}`}
      >
        <span className={value.length ? `font-medium ${c.txt}` : "text-slate-600"}>{label}</span>
        <ChevronDown size={14} className={`text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute z-30 top-full left-0 mt-1 w-[340px] max-w-[90vw] bg-white border border-slate-200 rounded-xl shadow-lg p-2 flex flex-col gap-2">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ຄົ້ນຫາເລກບັນຊີ / ຊື່ / ທະນາຄານ"
              className={`w-full pl-8 pr-2 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 ${c.ring}`}
            />
          </div>
          <div className="flex items-center justify-between text-xs px-1">
            <button type="button" onClick={toggleShown} disabled={!shown.length} className={`font-medium ${c.txt} hover:underline disabled:opacity-40`}>
              {allShownSelected ? "ຍົກເລີກທີ່ສະແດງ" : q ? "ເລືອກທີ່ສະແດງທັງໝົດ" : "ເລືອກທັງໝົດ"}
            </button>
            <button type="button" onClick={() => onChange([])} disabled={!value.length} className="text-red-600 hover:underline disabled:opacity-40">
              ລ້າງການເລືອກ
            </button>
          </div>
          <div className="max-h-64 overflow-y-auto flex flex-col">
            {shown.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">{options.length ? "ບໍ່ພົບບັນຊີ" : "ກຳລັງໂຫຼດບັນຊີ..."}</p>
            ) : (
              shown.map((o) => (
                <label key={o.BANK_ACCT} className={`flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer text-xs hover:bg-slate-50 ${sel.has(o.BANK_ACCT) ? c.hi : ""}`}>
                  <input type="checkbox" checked={sel.has(o.BANK_ACCT)} onChange={() => toggle(o.BANK_ACCT)} className={c.chk} />
                  <span className="font-medium text-slate-800 num">{o.BANK_ACCT}</span>
                  <span className="text-slate-400 truncate flex-1" title={o.BANK_ACCT_NAME ?? ""}>{o.BANK_ACCT_NAME ?? ""}</span>
                  <span className="text-slate-500 shrink-0">{[o.BANK_ID, o.CURENCY].filter(Boolean).join(" · ")}</span>
                </label>
              ))
            )}
          </div>
        </div>
      )}

      {value.length > 1 && (
        <div className="flex flex-wrap gap-1 max-w-[340px]">
          {value.slice(0, 4).map((a) => (
            <span key={a} className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] text-white ${c.chip}`}>
              {a}
              <button type="button" onClick={() => toggle(a)} aria-label={`ເອົາ ${a} ອອກ`}><X size={10} /></button>
            </span>
          ))}
          {value.length > 4 && <span className="text-[10px] text-slate-500 self-center">+{value.length - 4}</span>}
        </div>
      )}
    </div>
  );
}
