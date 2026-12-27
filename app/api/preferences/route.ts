import { NextResponse } from "next/server";
import { originOk } from "@/app/_lib/pay";
import { verifyEmailPurpose } from "@/app/_lib/emailLinks";
import { isOptedOut, normalizeEmail, setOptOut } from "@/app/_lib/emailPrefs";
import { clientIp, hashedRateKey, rateLimit, tooManyRequests } from "@/app/_lib/rateLimit";

const NO_STORE = { "Cache-Control": "no-store" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validEmail(value: unknown) {
  const email = normalizeEmail(value);
  return EMAIL_RE.test(email) && email.length <= 180 ? email : "";
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const email = validEmail(url.searchParams.get("e"));
  const token = url.searchParams.get("t") || "";
  if (!email || !verifyEmailPurpose("prefs", email, token)) {
    return NextResponse.json({ ok: false, error: "token" }, { status: 403, headers: NO_STORE });
  }
  const optedOut = await isOptedOut(email);
  return NextResponse.json({ ok: true, email, optedOut }, { headers: NO_STORE });
}

export async function POST(request: Request) {
  if (!originOk(request)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403, headers: NO_STORE });
  }
  const limited = await rateLimit(
    hashedRateKey("prefs", clientIp(request)),
    30,
    10 * 60_000,
  );
  if (!limited.ok) return tooManyRequests("rate", limited.retryAfter);
  const body = (await request.json().catch(() => null)) as {
    email?: unknown;
    token?: unknown;
    optOut?: unknown;
    marketing?: unknown;
  } | null;
  const email = validEmail(body?.email);
  const token = String(body?.token || "");
  if (!email || !verifyEmailPurpose("prefs", email, token)) {
    return NextResponse.json({ ok: false, error: "token" }, { status: 403, headers: NO_STORE });
  }
  const optOut =
    body?.optOut !== undefined ? Boolean(body.optOut) : body?.marketing !== undefined ? !Boolean(body.marketing) : true;
  await setOptOut(email, optOut);
  return NextResponse.json(
    { ok: true, email, optedOut: await isOptedOut(email) },
    { headers: NO_STORE },
  );
}
