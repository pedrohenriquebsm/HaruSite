import { adminHost } from "./hosts";

function env(name: string) {
  return (process.env[name] || "").trim();
}

/** URL pública da loja, usada no sitemap, robots.txt e links de e-mail. */
export function siteUrl() {
  return (env("SITE_URL") || "https://harunaturais.com.br").replace(/\/+$/, "");
}

/** URL pública do painel administrativo. */
export function adminUrl() {
  const configured = env("ADMIN_URL");
  if (configured) return configured.replace(/\/+$/, "");
  return `https://${adminHost()}`;
}

/** Aceita apenas caminho relativo do próprio site, sem virar redirect aberto. */
export function safeNextPath(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (
    !raw ||
    raw.length > 240 ||
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    raw.includes("\\") ||
    /[\u0000-\u001f]/.test(raw)
  ) {
    return "";
  }
  try {
    const parsed = new URL(raw, "https://haru.local");
    if (parsed.origin !== "https://haru.local") return "";
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "";
  }
}
