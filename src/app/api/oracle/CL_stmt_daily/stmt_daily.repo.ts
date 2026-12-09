// src/app/api/oracle/CL_stmt_daily/stmt_daily.repo.ts
// ─── ຂໍ້ມູນລາຍວັນຂອງແຕ່ລະບັນຊີ ໃນຊ່ວງວັນທີ່ເລືອກ (ເດືອນ ຫຼື ຈາກ–ຫາ) ─────────────────────────────
// ແຫຼ່ງ: CL_BCEL_STMT_DAILY (ຕາຕະລາງສະຫຼຸບລາຍວັນ ທີ່ໂຫຼດໄວ້ລ່ວງໜ້າຈາກ CL_BCEL_STMT — ເບິ່ງ CL_BCEL_STMT_DAILY.sql)
//         + CL_BANK_ACCT (CURENCY, BANK_ID)
// ໃຊ້ pool CL ເດີມ — ບໍ່ແກ້ໄຟລ໌ເດີມ
//
// ⚠ ຕ້ອງໂຫຼດຂໍ້ມູນເຂົ້າ CL_BCEL_STMT_DAILY ໃຫ້ຄົບຊ່ວງວັນທີ່ຈະເບິ່ງກ່ອນ (INSERT ... SELECT)
//   ວັນທີ່ຍັງບໍ່ໄດ້ໂຫຼດ ຈະບໍ່ມີແຖວ → ຍອດຈະຖືກຍົກຈາກວັນກ່ອນ (ເໝືອນວັນທີ່ບໍ່ມີເຄື່ອນໄຫວ)
import { withClConnection } from "../CL/cl.connection";

const OPT = { outFormat: 4002, fetchArraySize: 500 };

/** dateTo ເປັນວັນທີ່ລວມ (inclusive) → ໃຊ້ < dateTo + 1 ວັນ (ຄິດແບບ UTC ກັນວັນເລື່ອນ) */
export function nextDay(d: string): string {
  const [y, m, dd] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, dd + 1)).toISOString().slice(0, 10);
}

export interface StmtDailyRow {
  BANK_ACCT: string;
  DAY: string;
  OPEN: number | null; // ຍອດຕົ້ນວັນ (ຕໍ່ໂສ້)
  CLOSE: number | null; // ຍອດທ້າຍວັນ (ຕໍ່ໂສ້)
  DR: number; // ລວມເງິນ ໜີ້
  CR: number; // ລວມເງິນ ມີ
  N_DR: number; // ຈຳນວນລາຍການ ໜີ້
  N_CR: number; // ຈຳນວນລາຍການ ມີ
  MULTI: number; // 1 = ຂໍ້ມູນຕໍ່ໂສ້ບໍ່ສອດຄ່ອງ
}
export interface StmtPriorRow { BANK_ACCT: string; PRIOR_BAL: number }
export interface StmtAcctRow { BANK_ACCT: string; BANK_ACCT_NAME: string | null; BANK_ID: string | null; CURENCY: string | null }

export async function getClStmtDaily(dateFrom: string, dateTo: string) {
  const to = nextDay(dateTo);
  const n = (v: unknown) => Number(v ?? 0);
  const nn = (v: unknown) => (v == null ? null : Number(v));

  const daySql = `
    SELECT BANK_ACCT, TO_CHAR(BANK_DAY,'YYYY-MM-DD') AS DAY,
           DR, CR, N_DR, N_CR, OPEN_BAL, CLOSE_BAL, MULTI
    FROM   CL_BCEL_STMT_DAILY
    WHERE  BANK_DAY >= TO_DATE(:dFrom,'YYYY-MM-DD')
    AND    BANK_DAY <  TO_DATE(:dTo,'YYYY-MM-DD')
    ORDER  BY BANK_ACCT, BANK_DAY`;

  // ຍອດກ່ອນຊ່ວງ = ຍອດທ້າຍຂອງວັນສຸດທ້າຍກ່ອນ dateFrom ທີ່ຫາຍອດໄດ້ (ວັນທີ່ໜີ້=ມີ ຍອດບໍ່ປ່ຽນ ຈຶ່ງຂ້າມໄດ້)
  const priorSql = `
    SELECT BANK_ACCT,
           MAX(CLOSE_BAL) KEEP (DENSE_RANK LAST ORDER BY BANK_DAY) AS PRIOR_BAL
    FROM   CL_BCEL_STMT_DAILY
    WHERE  BANK_DAY < TO_DATE(:dFrom,'YYYY-MM-DD')
    AND    CLOSE_BAL IS NOT NULL
    GROUP  BY BANK_ACCT`;

  return withClConnection(async (conn) => {
    const [dayRes, priorRes, acctRes] = await Promise.all([
      conn.execute(daySql, { dFrom: dateFrom, dTo: to }, OPT),
      conn.execute(priorSql, { dFrom: dateFrom }, OPT),
      conn.execute(
        `SELECT TRIM(BANK_ACCT) AS BANK_ACCT, BANK_ACCT_NAME, BANK_ID, CURENCY FROM CL_BANK_ACCT ORDER BY BANK_ACCT`,
        {},
        OPT,
      ),
    ]);

    /* eslint-disable @typescript-eslint/no-explicit-any */
    const days: StmtDailyRow[] = ((dayRes.rows as any[]) ?? []).map((r) => ({
      BANK_ACCT: String(r.BANK_ACCT ?? "").trim(),
      DAY: String(r.DAY),
      OPEN: nn(r.OPEN_BAL),
      CLOSE: nn(r.CLOSE_BAL),
      DR: n(r.DR),
      CR: n(r.CR),
      N_DR: n(r.N_DR),
      N_CR: n(r.N_CR),
      MULTI: n(r.MULTI),
    }));
    const prior: StmtPriorRow[] = ((priorRes.rows as any[]) ?? []).map((r) => ({
      BANK_ACCT: String(r.BANK_ACCT ?? "").trim(),
      PRIOR_BAL: Number(r.PRIOR_BAL),
    }));
    const accts: StmtAcctRow[] = ((acctRes.rows as any[]) ?? []).map((r) => ({
      BANK_ACCT: String(r.BANK_ACCT ?? "").trim(), BANK_ACCT_NAME: r.BANK_ACCT_NAME ?? null, BANK_ID: r.BANK_ID ?? null, CURENCY: r.CURENCY ?? null,
    }));
    /* eslint-enable @typescript-eslint/no-explicit-any */

    return { days, prior, accts };
  });
}
