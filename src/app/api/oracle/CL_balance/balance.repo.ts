// src/app/api/oracle/CL_balance/balance.repo.ts
// ─── ຍອດຍົກມາ/ເຄື່ອນໄຫວ/ຍອດເຫຼືອທ້າຍ ຂອງແຕ່ລະບັນຊີ CL ───────────────────────────────
// ແຫຼ່ງ: CL_BCEL_STMT_DAILY (ຕາຕະລາງສະຫຼຸບລາຍວັນ ໂຫຼດໄວ້ຈາກ CL_BCEL_STMT — ເບິ່ງ CL_BCEL_STMT_DAILY.sql)
//         JOIN CL_BANK_ACCT (BANK_ID = ທະນາຄານ, CURENCY = ສະກຸນເງິນ)
// ລວມໃນ DB ເລີຍ → ໄດ້ 1 ແຖວ / ບັນຊີ (ບໍ່ດຶງລາຍວັນມາລວມໃນ Node)
// ບັນຊີທີ່ຢູ່ໃນ CL_BANK_ACCT ຈະອອກສະເໝີ (ເຖິງບໍ່ມີທຸລະກຳ) · ບັນຊີທີ່ບໍ່ຢູ່ໃນ CL_BANK_ACCT ກໍ່ອອກ (ບໍ່ມີສະກຸນເງິນ)
//
// ວິທີຄິດ (ຕໍ່ບັນຊີ) — ຄືກັບໜ້າ CL_stmt_daily_report:
//   ຍອດຍົກມາ    = ຍອດທ້າຍຂອງວັນສຸດທ້າຍກ່ອນຊ່ວງ · ຖ້າບໍ່ມີ → ຍອດຕົ້ນຂອງລາຍການທຳອິດໃນຊ່ວງ
//   ໜີ້ / ມີ     = ລວມ DR / CR ໃນຊ່ວງ
//   ຍອດເຫຼືອທ້າຍ = ຍອດຍົກມາ + ມີ − ໜີ້
// ⚠ ຕ້ອງໂຫຼດ CL_BCEL_STMT_DAILY ໃຫ້ຄົບຊ່ວງວັນທີ່ຈະເບິ່ງກ່ອນ
import { withClConnection } from "../CL/cl.connection";

const OPT = { outFormat: 4002, fetchArraySize: 200 };

/** dateTo ເປັນວັນທີ່ລວມ (inclusive) → ໃຊ້ < dateTo + 1 ວັນ (ຄິດແບບ UTC ກັນວັນເລື່ອນ) */
function nextDay(d: string): string {
  const [y, m, dd] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, dd + 1)).toISOString().slice(0, 10);
}

export interface ClBalanceRawRow {
  BANK_ACCT: string;
  BANK_ACCT_NAME: string | null;
  BANK_ID: string | null;
  CURENCY: string | null;
  OPEN_BAL: number | null;
  PRIOR_BAL: number | null;
  DR: number;
  CR: number;
  CLOSE_BAL: number | null;
  FIRST_DATE: string | null;
  LAST_DATE: string | null;
  CNT: number; // ຈຳນວນວັນທີ່ມີຂໍ້ມູນໃນຊ່ວງ
  N_DR: number; // ຈຳນວນລາຍການ ໜີ້ ໃນຊ່ວງ
  N_CR: number; // ຈຳນວນລາຍການ ມີ ໃນຊ່ວງ
  MULTI: number; // ຈຳນວນວັນທີ່ BALANCE ບໍ່ເທົ່າກັນລະຫວ່າງ TXN_TYPE
}

export async function getClBalanceRows(dateFrom: string, dateTo: string): Promise<ClBalanceRawRow[]> {
  const sql = `
    WITH IN_R AS (
      SELECT BANK_ACCT,
             SUM(DR) AS DR, SUM(CR) AS CR, SUM(N_DR) AS N_DR, SUM(N_CR) AS N_CR,
             TO_CHAR(MIN(BANK_DAY),'YYYY-MM-DD') AS FIRST_DATE,
             TO_CHAR(MAX(BANK_DAY),'YYYY-MM-DD') AS LAST_DATE,
             COUNT(*) AS CNT
      FROM   CL_BCEL_STMT_DAILY
      WHERE  BANK_DAY >= TO_DATE(:dFrom,'YYYY-MM-DD')
      AND    BANK_DAY <  TO_DATE(:dTo,'YYYY-MM-DD')
      GROUP  BY BANK_ACCT
    ),
    FST AS (
      -- ລາຍການທຳອິດໃນຊ່ວງ ທີ່ຫາຍອດໄດ້ (ໃຊ້ເປັນຍອດເລີ່ມຕົ້ນ ເມື່ອບໍ່ມີຍອດກ່ອນຊ່ວງ)
      SELECT BANK_ACCT,
             MIN(OPEN_BAL)  KEEP (DENSE_RANK FIRST ORDER BY BANK_DAY) AS F_OPEN,
             MIN(CLOSE_BAL) KEEP (DENSE_RANK FIRST ORDER BY BANK_DAY) AS F_CLOSE,
             MIN(CR - DR)   KEEP (DENSE_RANK FIRST ORDER BY BANK_DAY) AS F_NET,
             MIN(MULTI)     KEEP (DENSE_RANK FIRST ORDER BY BANK_DAY) AS F_MULTI
      FROM   CL_BCEL_STMT_DAILY
      WHERE  BANK_DAY >= TO_DATE(:dFrom,'YYYY-MM-DD')
      AND    BANK_DAY <  TO_DATE(:dTo,'YYYY-MM-DD')
      AND    (OPEN_BAL IS NOT NULL OR CLOSE_BAL IS NOT NULL)
      GROUP  BY BANK_ACCT
    ),
    PRV AS (
      SELECT BANK_ACCT,
             MAX(CLOSE_BAL) KEEP (DENSE_RANK LAST ORDER BY BANK_DAY) AS PRIOR_BAL
      FROM   CL_BCEL_STMT_DAILY
      WHERE  BANK_DAY < TO_DATE(:dFrom,'YYYY-MM-DD')
      AND    CLOSE_BAL IS NOT NULL
      GROUP  BY BANK_ACCT
    ),
    BASE AS (
      SELECT TRIM(BANK_ACCT) AS BANK_ACCT FROM CL_BANK_ACCT
      UNION SELECT BANK_ACCT FROM IN_R
      UNION SELECT BANK_ACCT FROM PRV
    )
    SELECT b.BANK_ACCT,
           a.BANK_ACCT_NAME, a.BANK_ID, a.CURENCY,
           p.PRIOR_BAL, f.F_OPEN, f.F_CLOSE, f.F_NET, f.F_MULTI,
           NVL(i.DR,0) AS DR, NVL(i.CR,0) AS CR, NVL(i.N_DR,0) AS N_DR, NVL(i.N_CR,0) AS N_CR,
           i.FIRST_DATE, i.LAST_DATE, NVL(i.CNT,0) AS CNT
    FROM   BASE b
    LEFT JOIN CL_BANK_ACCT a ON TRIM(a.BANK_ACCT) = b.BANK_ACCT
    LEFT JOIN IN_R i ON i.BANK_ACCT = b.BANK_ACCT
    LEFT JOIN FST  f ON f.BANK_ACCT = b.BANK_ACCT
    LEFT JOIN PRV  p ON p.BANK_ACCT = b.BANK_ACCT
    ORDER  BY a.CURENCY, b.BANK_ACCT`;

  return withClConnection(async (conn) => {
    const res = await conn.execute(sql, { dFrom: dateFrom, dTo: nextDay(dateTo) }, OPT);
    const n = (v: unknown) => (v == null ? null : Number(v));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return ((res.rows as any[]) ?? []).map((r) => {
      const priorBal = n(r.PRIOR_BAL);
      const cnt = Number(r.CNT ?? 0);
      const dr = Number(r.DR ?? 0);
      const cr = Number(r.CR ?? 0);

      // ຍອດຍົກມາ: ຍອດກ່ອນຊ່ວງ → ຍອດຕົ້ນລາຍການທຳອິດ (ຫຼື ຍອດທ້າຍ − (ມີ−ໜີ້)) → ບໍ່ມີ = null
      let open: number | null = priorBal;
      let multi = 0;
      if (open == null && cnt > 0) {
        const fOpen = n(r.F_OPEN);
        const fClose = n(r.F_CLOSE);
        if (fOpen != null) {
          open = fOpen;
          if (Number(r.F_MULTI ?? 0) === 1) multi = 1;
        } else if (fClose != null) {
          open = fClose - Number(r.F_NET ?? 0);
          multi = 1; // ຍອດເລີ່ມຕົ້ນຄິດຈາກຍອດທ້າຍ — ບໍ່ຊັດເຈນ 100%
        } else {
          multi = 1; // ມີລາຍການ ແຕ່ຫາຍອດເລີ່ມຕົ້ນບໍ່ໄດ້
        }
      }
      return {
        BANK_ACCT: String(r.BANK_ACCT ?? "").trim(),
        BANK_ACCT_NAME: r.BANK_ACCT_NAME ?? null,
        BANK_ID: r.BANK_ID ?? null,
        CURENCY: r.CURENCY ?? null,
        OPEN_BAL: open,
        PRIOR_BAL: priorBal,
        DR: dr,
        CR: cr,
        CLOSE_BAL: cnt > 0 ? (open ?? 0) + cr - dr : null,
        FIRST_DATE: r.FIRST_DATE ?? null,
        LAST_DATE: r.LAST_DATE ?? null,
        CNT: cnt,
        N_DR: Number(r.N_DR ?? 0),
        N_CR: Number(r.N_CR ?? 0),
        MULTI: multi,
      };
    });
  });
}
