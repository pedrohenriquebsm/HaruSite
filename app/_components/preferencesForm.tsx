"use client";

import { useState } from "react";
import { useI18n } from "@/app/_lib/i18n";

export default function PreferencesForm({
  email,
  token,
  valid,
  initialOptedOut,
  fromUnsubscribe,
}: {
  email: string;
  token: string;
  valid: boolean;
  initialOptedOut: boolean;
  fromUnsubscribe: boolean;
}) {
  const { t } = useI18n();
  const [subscribed, setSubscribed] = useState(
    fromUnsubscribe ? false : !initialOptedOut,
  );
  const [optedOut, setOptedOut] = useState(initialOptedOut);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    setNote("");
    setError("");
    try {
      const response = await fetch("/api/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email, token, optOut: !subscribed }),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        optedOut?: boolean;
      } | null;
      if (!response.ok || !data?.ok) {
        setError(t("prefs.err"));
        return;
      }
      setOptedOut(Boolean(data.optedOut));
      setSubscribed(!data.optedOut);
      setNote(data.optedOut ? t("prefs.optOutOk") : t("prefs.ok"));
    } catch {
      setError(t("prefs.err"));
    } finally {
      setBusy(false);
    }
  }

  if (!valid) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 py-12 text-sm">
        <h1 className="font-display text-3xl font-medium text-olive-deep">
          {t("prefs.title")}
        </h1>
        <p className="mt-4 border border-error/30 bg-error/10 p-4 text-error" role="alert">
          {t("prefs.invalid")}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-10 text-sm sm:py-14">
      <div>
        <h1 className="font-display text-3xl font-medium text-olive-deep sm:text-4xl">
          {t("prefs.title")}
        </h1>
        <p className="mt-2 text-muted">{t("prefs.lead")}</p>
        <p className="mt-1 text-xs text-muted">{email}</p>
      </div>

      <form
        className="flex flex-col gap-4 border border-black/10 bg-white/40 p-4 sm:p-5"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            className="checkbox checkbox-sm mt-0.5 rounded-none border-olive-deep"
            checked={subscribed}
            onChange={(event) => setSubscribed(event.target.checked)}
            disabled={busy}
          />
          <span>
            <span className="block font-medium text-olive-deep">
              {t("prefs.marketing")}
            </span>
            <span className="mt-1 block text-xs text-muted">{t("prefs.optOutHint")}</span>
          </span>
        </label>

        <p className="text-xs text-muted" role="status">
          {optedOut ? t("prefs.optedOut") : t("prefs.subscribed")}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="btn rounded-none btn-sm bg-olive-deep text-xs font-light uppercase tracking-widest text-white hover:bg-forest"
          >
            {busy ? "…" : t("prefs.save")}
          </button>
          {note ? (
            <span className="text-xs text-muted" role="status">
              {note}
            </span>
          ) : null}
        </div>
        {error ? (
          <p className="border border-error/30 bg-error/10 px-3 py-2 text-xs text-error" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </div>
  );
}
