import { NextResponse } from "next/server";
import { credentialState, originOk } from "@/app/_lib/pay";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  if (!originOk(request)) {
    return NextResponse.json({ ok: false, error: "origin" }, { status: 403, headers: NO_STORE });
  }
  const state = credentialState();
  if (!state.ok) {
    return NextResponse.json(
      { ok: false, error: state.error },
      { status: 503, headers: NO_STORE },
    );
  }
  return NextResponse.json(
    { ok: true, publicKey: state.publicKey, live: state.live },
    { headers: NO_STORE },
  );
}
