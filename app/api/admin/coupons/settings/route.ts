import { NextResponse } from "next/server";
import { isAdmin } from "@/app/_lib/adminAuth";
import { jsonError } from "@/app/_lib/http";
import { originOk } from "@/app/_lib/pay";
import { setFreeShippingThreshold } from "@/app/_lib/coupons";

export async function PATCH(request: Request) {
  if (!originOk(request)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403 });
  }
  if (!(await isAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const body = (await request.json().catch(() => null)) as
      | { thresholdCents?: unknown }
      | null;
    const raw = body?.thresholdCents;
    let value: number | null;
    if (raw === null || raw === "" || raw === undefined) {
      value = null;
    } else {
      const number = Number(raw);
      if (!Number.isInteger(number) || number < 0) {
        return NextResponse.json({ ok: false, error: "settings" }, { status: 400 });
      }
      value = number;
    }
    await setFreeShippingThreshold(value);
    return NextResponse.json({ ok: true, thresholdCents: value && value > 0 ? value : null });
  } catch (error) {
    return jsonError(error);
  }
}
