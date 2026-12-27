import { NextResponse } from "next/server";
import { isAdmin } from "@/app/_lib/adminAuth";
import { jsonError } from "@/app/_lib/http";
import { originOk } from "@/app/_lib/pay";
import { deleteCoupon, updateCoupon, validateCouponInput } from "@/app/_lib/coupons";

async function admin(request: Request) {
  if (!originOk(request)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403 });
  }
  if (!(await isAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  return null;
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = await admin(request);
  if (denied) return denied;
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const input = validateCouponInput(body);
    const coupon = await updateCoupon(id, input);
    return NextResponse.json({ ok: true, coupon });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = await admin(request);
  if (denied) return denied;
  try {
    const { id } = await context.params;
    await deleteCoupon(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
