import { NextResponse } from "next/server";
import { isAdmin } from "@/app/_lib/adminAuth";
import { jsonError } from "@/app/_lib/http";
import { originOk } from "@/app/_lib/pay";
import {
  createCoupon,
  getFreeShippingThreshold,
  listCoupons,
  listRedemptions,
  validateCouponInput,
} from "@/app/_lib/coupons";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  if (!originOk(request, true)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403 });
  }
  if (!(await isAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  const [coupons, redemptions, thresholdCents] = await Promise.all([
    listCoupons(),
    listRedemptions(100),
    getFreeShippingThreshold(),
  ]);
  return NextResponse.json(
    { ok: true, coupons, redemptions, thresholdCents },
    { headers: NO_STORE },
  );
}

export async function POST(request: Request) {
  if (!originOk(request)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403 });
  }
  if (!(await isAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    const input = validateCouponInput(body);
    const coupon = await createCoupon(input);
    return NextResponse.json({ ok: true, coupon });
  } catch (error) {
    return jsonError(error);
  }
}
