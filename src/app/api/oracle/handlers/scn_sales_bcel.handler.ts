import { NextResponse } from "next/server";
import { ACCOUNTS, VIEWS } from "../config/constants";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Conn = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type OPT = any;

// ════════════════════════════════════════════════════════════════════════
//  ຍອດຂາຍ SCN ຜ່ານ BCEL E-Commerce (BCEL_CR)
//   O_SCN_BCEL_STMT · BCEL_ACCT = 0101100200577
//   TXN_TYPE = BCEL_ECOM_SCN_EASY_SETTLE
//   mode=draw : 1 ງວດ = 1 ແຖວ (ວັນທີ = LOTLINK_BILL_SCN.DRAW_DATE)
//   mode=date : 1 ວັນ = 1 ແຖວ (BCEL_DATE)
// ════════════════════════════════════════════════════════════════════════
const TXN_TYPE = "BCEL_ECOM_SCN_EASY_SETTLE";

// ປ້ອງກັນ ORA-01722 ຖ້າ DRAWID ມີຄ່າທີ່ບໍ່ແມ່ນຕົວເລກ
const DRAW_NUM = `CASE WHEN REGEXP_LIKE(TRIM(DRAWID), '^[0-9]+$') THEN TO_NUMBER(TRIM(DRAWID)) END`;

function toYMD(value: unknown): string | null {
  if (value == null) return null;
  const d = value instanceof Date ? value : new Date(value as string);
  if (isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const badRequest = (error: string) => NextResponse.json({ error }, { status: 400 });

export async function handleScnSalesBcel(
  conn: Conn,
  OPT_OBJ: OPT,
  params: URLSearchParams,
) {
  const byDate = params.get("mode") === "date";
  const from = (params.get(byDate ? "date_from" : "draw_from") ?? "").trim();
  const to = (params.get(byDate ? "date_to" : "draw_to") ?? "").trim();
  const valid = byDate ? /^\d{4}-\d{2}-\d{2}$/ : /^\d+$/;

  if ((!from && !to) || [from, to].some((v) => v && !valid.test(v))) {
    return badRequest(byDate ? "ກະລຸນາເລືອກວັນທີໃຫ້ຖືກຕ້ອງ" : "ກະລຸນາໃສ່ເລກງວດໃຫ້ຖືກຕ້ອງ");
  }

  const base = [`BCEL_ACCT = :acct`, `TXN_TYPE = :txnType`];
  const baseBinds = { acct: ACCOUNTS.BCEL_SCN_SALES, txnType: TXN_TYPE };
  const conditions = [...base];
  const binds: Record<string, string | number> = { ...baseBinds };

  if (from) {
    conditions.push(byDate ? `BCEL_DATE >= TO_DATE(:fromVal, 'YYYY-MM-DD')` : `${DRAW_NUM} >= :fromVal`);
    binds.fromVal = byDate ? from : Number(from);
  }
  if (to) {
    conditions.push(byDate ? `BCEL_DATE < TO_DATE(:toVal, 'YYYY-MM-DD') + 1` : `${DRAW_NUM} <= :toVal`);
    binds.toVal = byDate ? to : Number(to);
  }
  const where = conditions.join(" AND ");

  const sql = byDate
    ? `
    SELECT TRUNC(BCEL_DATE) AS TXN_DATE, COUNT(*) AS TT_TXN, SUM(NVL(BCEL_CR, 0)) AS AMOUNT
    FROM ${VIEWS.SCN_BCEL_STMT}
    WHERE ${where}
    GROUP BY TRUNC(BCEL_DATE)
    ORDER BY TRUNC(BCEL_DATE)`
    : `
    WITH sales AS (
      SELECT ${DRAW_NUM} AS DRAW_NO, COUNT(*) AS TT_TXN, SUM(NVL(BCEL_CR, 0)) AS AMOUNT
      FROM ${VIEWS.SCN_BCEL_STMT}
      WHERE ${where}
      GROUP BY ${DRAW_NUM}
    ),
    draws AS (
      SELECT ${DRAW_NUM} AS DRAW_NO, MIN(DRAW_DATE) AS DRAW_DATE
      FROM ${VIEWS.LOTLINK_BILL_SCN}
      WHERE ${DRAW_NUM} IN (SELECT DRAW_NO FROM sales)
      GROUP BY ${DRAW_NUM}
    )
    SELECT sales.*, draws.DRAW_DATE AS TXN_DATE
    FROM sales
    LEFT JOIN draws ON draws.DRAW_NO = sales.DRAW_NO
    ORDER BY sales.DRAW_NO`;

  const result = await conn.execute(sql, binds, OPT_OBJ);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = (result.rows ?? []).map((r: any) => ({
    DRAWID: byDate ? "" : String(r.DRAW_NO ?? ""),
    TXN_DATE: toYMD(r.TXN_DATE),
    TT_TXN: Number(r.TT_TXN ?? 0),
    AMOUNT: Number(r.AMOUNT ?? 0),
  }));

  // ລາຍການທີ່ບໍ່ມີເລກງວດ ຈະບໍ່ຕິດໃນການກອງຕາມງວດ — ນັບໄວ້ເພື່ອເຕືອນຜູ້ໃຊ້
  let noDraw = { count: 0, amount: 0 };
  if (!byDate) {
    const res = await conn.execute(
      `SELECT COUNT(*) AS TT_TXN, SUM(NVL(BCEL_CR, 0)) AS AMOUNT
       FROM ${VIEWS.SCN_BCEL_STMT}
       WHERE ${base.join(" AND ")} AND ${DRAW_NUM} IS NULL`,
      baseBinds,
      OPT_OBJ,
    );
    noDraw = {
      count: Number(res.rows?.[0]?.TT_TXN ?? 0),
      amount: Number(res.rows?.[0]?.AMOUNT ?? 0),
    };
  }

  return NextResponse.json({ rows, noDraw });
}
