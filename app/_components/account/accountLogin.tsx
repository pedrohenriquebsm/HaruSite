"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/app/_lib/i18n";
import { useCart } from "../cart/cartContext";

const INPUT_CLASS =
  "input input-bordered h-[2.55rem] min-h-[2.55rem] min-w-0 rounded-none border border-olive-deep bg-ivory text-[16px] text-text focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-olive-deep";

async function post(
  path: string,
  body: unknown,
): Promise<{ status: number; ok?: boolean; error?: string }> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  const data = ((await response.json().catch(() => null)) ?? {}) as {
    ok?: boolean;
    error?: string;
  };
  return { ...data, status: response.status };
}

export default function AccountLogin({
  next = "/conta",
  initialEmail = "",
}: {
  next?: string;
  initialEmail?: string;
}) {
  const { t, lang } = useI18n();
  const { refreshAccount } = useCart();
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState(false);

  const checkSession = useCallback(async () => {
    try {
      const profile = await refreshAccount();
      if (!profile) return false;
      router.refresh();
      return true;
    } catch {
      return false;
    }
  }, [refreshAccount, router]);

  useEffect(() => {
    if (!sent) return;
    const timer = window.setInterval(() => void checkSession(), 4000);
    return () => window.clearInterval(timer);
  }, [sent, checkSession]);

  async function requestLink() {
    const clean = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) {
      setError(true);
      setNote(t("account.emailErr"));
      return;
    }
    setBusy(true);
    setNote("");
    try {
      const result = await post("/api/auth/request-link", { email: clean, lang, next });
      if (!result.ok) {
        setError(true);
        setNote(result.error === "email" ? t("account.emailErr") : t("account.linkErr"));
        return;
      }
      setSent(true);
      setError(false);
    } catch {
      setError(true);
      setNote(t("account.linkErr"));
    } finally {
      setBusy(false);
    }
  }

  async function enterCode() {
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6) {
      setError(true);
      setNote(t("account.codeErr"));
      return;
    }
    setBusy(true);
    setNote("");
    try {
      const result = await post("/api/auth/verify-code", {
        email: email.trim().toLowerCase(),
        code: digits,
      });
      if (!result.ok) {
        setError(true);
        setNote(
          t(
            result.error === "expired"
              ? "account.codeExpired"
              : result.error === "locked" || result.error === "rate"
                ? "account.codeLocked"
                : "account.codeErr",
          ),
        );
        return;
      }
      await refreshAccount();
      router.push(next);
      router.refresh();
    } catch {
      setError(true);
      setNote(t("account.linkErr"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 py-8 text-sm">
      <h2 className="font-display text-2xl font-medium text-olive-deep">
        {sent ? t("account.codeTitle") : t("account.loginTitle")}
      </h2>
      {!sent ? (
        <>
          <p className="text-xs font-light leading-relaxed text-muted">{t("account.loginText")}</p>
          <label className="flex flex-col gap-1 text-[0.72rem] uppercase tracking-[0.14em] text-olive" htmlFor="accountEmail">
            {t("account.email")}
          </label>
          <input
            id="accountEmail"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={`${INPUT_CLASS} w-full`}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void requestLink()}
            className="btn rounded-none border-olive-deep bg-olive-deep text-xs font-light uppercase tracking-widest text-white"
          >
            {t("account.sendCode")}
          </button>
        </>
      ) : (
        <>
          <p className="text-xs font-light leading-relaxed text-text">
            {t("account.codeSent", { email: email.trim().toLowerCase() })}
          </p>
          <label className="flex flex-col gap-1 text-[0.72rem] uppercase tracking-[0.14em] text-olive" htmlFor="accountCode">
            {t("account.code")}
          </label>
          <input
            id="accountCode"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            className={`${INPUT_CLASS} w-full`}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void enterCode()}
            className="btn rounded-none border-olive-deep bg-olive-deep text-xs font-light uppercase tracking-widest text-white"
          >
            {t("account.enter")}
          </button>
          <p className="text-xs text-muted">{t("account.linkWait")}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void checkSession()}
            className="btn rounded-none btn-outline border-olive-deep text-xs font-light uppercase tracking-widest text-olive-deep"
          >
            {t("account.linkCheck")}
          </button>
          <button
            type="button"
            onClick={() => {
              setSent(false);
              setCode("");
              setNote("");
              setError(false);
            }}
            className="btn rounded-none btn-ghost btn-sm text-xs uppercase tracking-widest text-muted"
          >
            {t("account.otherEmail")}
          </button>
        </>
      )}
      {note ? (
        <p
          role={error ? "alert" : "status"}
          className={
            error
              ? "rounded border border-error/20 bg-error/10 px-3 py-2 text-xs text-error"
              : "rounded border border-black/10 bg-black/5 px-3 py-2 text-xs text-muted"
          }
        >
          {note}
        </p>
      ) : null}
    </div>
  );
}
