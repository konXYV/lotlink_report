// src/app/api/oracle/CL_accts/route.ts
// GET /api/oracle/CL_accts  →  { accts: [{ BANK_ACCT, BANK_ACCT_NAME, BANK_ID, CURENCY }] }
// ລາຍການບັນຊີ ສຳລັບ filter ເລືອກເລກບັນຊີ (ໜ້າຍອດຍົກມາ ແລະ ໜ້າສະເຕັດເມັ້ນລາຍວັນ) · route ແຍກຕ່າງຫາກ
import { NextResponse } from "next/server";
import { withClConnection } from "../CL/cl.connection";

export async function GET() {
  try {
    const accts = await withClConnection(async (conn) => {
      const res = await conn.execute(
        `SELECT TRIM(BANK_ACCT) AS BANK_ACCT, BANK_ACCT_NAME, BANK_ID, CURENCY FROM CL_BANK_ACCT ORDER BY CURENCY, BANK_ACCT`,
        {},
        { outFormat: 4002 },
      );
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return ((res.rows as any[]) ?? []).map((r) => ({
        BANK_ACCT: String(r.BANK_ACCT ?? "").trim(),
        BANK_ACCT_NAME: r.BANK_ACCT_NAME ?? null,
        BANK_ID: r.BANK_ID ?? null,
        CURENCY: r.CURENCY ?? null,
      }));
    });
    return NextResponse.json({ accts });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[CL Accts API]", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
