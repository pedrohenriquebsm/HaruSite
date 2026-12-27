import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { siteUrl } from "./site";

function secret() {
  return (
    (process.env.EMAIL_TOKEN_SECRET || "").trim() ||
    (process.env.ADMIN_SESSION_SECRET || "").trim() ||
    "haru-email-dev-secret"
  );
}

function digest(purpose: string, value: string) {
  return createHmac("sha256", secret())
    .update(`${purpose}:${value}`)
    .digest("hex");
}

export function signEmailPurpose(purpose: string, value: string) {
  return digest(purpose, value).slice(0, 40);
}

export function verifyEmailPurpose(purpose: string, value: string, token: string) {
  if (!token || token.length > 80) return false;
  const expected = Buffer.from(signEmailPurpose(purpose, value), "hex");
  const given = Buffer.from(token.trim(), "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Token do link de preferências/descadastro de uma pessoa pelo e-mail. */
export function preferencesToken(email: string) {
  return signEmailPurpose("prefs", email.trim().toLowerCase());
}

export function preferencesUrl(email: string) {
  const clean = email.trim().toLowerCase();
  const token = preferencesToken(clean);
  return `${siteUrl()}/preferencias?e=${encodeURIComponent(clean)}&t=${token}`;
}

export function unsubscribeUrl(email: string) {
  return `${preferencesUrl(email)}&optout=1`;
}

/** Token do formulário de avaliação pós-compra de um pedido. */
export function feedbackToken(orderId: string) {
  return signEmailPurpose("feedback", orderId);
}

export function feedbackUrl(reference: string, orderId: string) {
  return `${siteUrl()}/avaliar/${encodeURIComponent(reference)}?t=${feedbackToken(orderId)}`;
}

/**
 * Token de recuperação de carrinho derivado do id da recuperação. Só o hash
 * fica no banco; o token em claro é recalculado ao montar o link do e-mail.
 */
export function recoveryToken(recoveryId: string) {
  return digest("cart-recovery", recoveryId).slice(0, 48);
}

export function recoveryTokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
