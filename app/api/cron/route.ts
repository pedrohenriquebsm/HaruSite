import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { isAdmin } from "@/app/_lib/adminAuth";
import { processDueEmails } from "@/app/_lib/emailJobs";

const NO_STORE = { "Cache-Control": "no-store" };

function safeEqual(a: string, b: string) {
  if (!a || !b) return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function headerSecret(request: Request) {
  const auth = request.headers.get("authorization") || "";
  if (/^Bearer\s+/i.test(auth)) return auth.replace(/^Bearer\s+/i, "").trim();
  return (request.headers.get("x-cron-secret") || "").trim();
}

async function authorized(request: Request) {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (secret) return safeEqual(headerSecret(request), secret);
  if (process.env.NODE_ENV !== "production") return true;
  return isAdmin();
}

async function run(request: Request) {
  if (!(await authorized(request))) {
    return NextResponse.json({ ok: false, error: "auth" }, { status: 401, headers: NO_STORE });
  }
  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get("limit") || 50);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(200, Math.floor(rawLimit))) : 50;
  try {
    const result = await processDueEmails({ limit });
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (error) {
    console.error(
      "Cron de e-mails falhou:",
      error instanceof Error ? error.message : "erro",
    );
    return NextResponse.json({ ok: false, error: "server" }, { status: 500, headers: NO_STORE });
  }
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
