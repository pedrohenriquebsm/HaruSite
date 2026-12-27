import { db } from "./db";

export function normalizeEmail(value: unknown) {
  return String(value ?? "").trim().toLowerCase().slice(0, 180);
}

export async function isOptedOut(emailInput: string): Promise<boolean> {
  const email = normalizeEmail(emailInput);
  if (!email) return false;
  try {
    const row = await db.first<{ email: string }>(
      "SELECT email FROM email_opt_outs WHERE email=?",
      [email],
    );
    return Boolean(row);
  } catch {
    return false;
  }
}

export async function setOptOut(emailInput: string, optOut: boolean): Promise<void> {
  const email = normalizeEmail(emailInput);
  if (!email) return;
  const at = new Date().toISOString();
  if (optOut) {
    await db.run(
      "INSERT OR IGNORE INTO email_opt_outs(email,created_at) VALUES (?,?)",
      [email, at],
    );
    // Carrinhos ativos deste e-mail deixam de gerar lembretes.
    await db
      .run(
        "UPDATE cart_recoveries SET status='opted_out',updated_at=? WHERE lower(email)=? AND status='active'",
        [at, email],
      )
      .catch(() => undefined);
    await db
      .run(
        `UPDATE email_deliveries SET status='cancelled',last_error='opt_out',updated_at=?
         WHERE lower(email)=? AND category IN ('lifecycle','recovery') AND status='pending'`,
        [at, email],
      )
      .catch(() => undefined);
  } else {
    await db.run("DELETE FROM email_opt_outs WHERE email=?", [email]);
  }
}

export async function listOptOuts(limit = 200): Promise<{ email: string; createdAt: string }[]> {
  const rows = await db.all<{ email: string; created_at: string }>(
    "SELECT email,created_at FROM email_opt_outs ORDER BY created_at DESC LIMIT ?",
    [Math.max(1, Math.min(1000, Math.floor(limit)))],
  );
  return rows.map((row) => ({ email: row.email, createdAt: row.created_at }));
}

export async function countOptOuts(): Promise<number> {
  const row = await db.first<{ total: number }>("SELECT COUNT(*) AS total FROM email_opt_outs");
  return Number(row?.total ?? 0);
}
