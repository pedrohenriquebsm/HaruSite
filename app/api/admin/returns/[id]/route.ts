import { NextResponse } from "next/server";
import { isAdmin } from "@/app/_lib/adminAuth";
import { jsonError } from "@/app/_lib/http";
import { originOk } from "@/app/_lib/pay";
import {
  applyReturnAction,
  findReturnById,
  listAdminReturns,
} from "@/app/_lib/returns";
import { findOrderById } from "@/app/_lib/store";
import { listRefundsForOrder } from "@/app/_lib/refunds";

const NO_STORE = { "Cache-Control": "no-store" };

async function denied(request: Request) {
  if (!originOk(request)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403, headers: NO_STORE });
  }
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "auth" }, { status: 401, headers: NO_STORE });
  }
  return null;
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const no = await denied(request);
  if (no) return no;
  const { id } = await context.params;
  const item = await findReturnById(id);
  if (!item) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404, headers: NO_STORE });
  }
  const [order, refunds, all] = await Promise.all([
    findOrderById(item.orderId),
    listRefundsForOrder(item.orderId),
    listAdminReturns({ limit: 500 }),
  ]);
  const joined = all.find((row) => row.id === id) || null;
  return NextResponse.json(
    { ok: true, return: joined, order, refunds },
    { headers: NO_STORE },
  );
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const no = await denied(request);
  if (no) return no;
  const { id } = await context.params;
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ ok: false, error: "action" }, { status: 400, headers: NO_STORE });
    }
    const updated = await applyReturnAction(id, body);
    return NextResponse.json({ ok: true, return: updated }, { headers: NO_STORE });
  } catch (error) {
    return jsonError(error);
  }
}
