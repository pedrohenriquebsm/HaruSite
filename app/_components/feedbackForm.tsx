"use client";

import { useState } from "react";
import { useI18n } from "@/app/_lib/i18n";

export default function FeedbackForm({
  reference,
  token,
  valid,
  initial,
}: {
  reference: string;
  token: string;
  valid: boolean;
  initial: { rating: number; comment: string } | null;
}) {
  const { t } = useI18n();
  const [rating, setRating] = useState(initial?.rating || 0);
  const [comment, setComment] = useState(initial?.comment || "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setError("");
    if (rating < 1 || rating > 5) {
      setError(t("feedback.ratingErr"));
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ reference, token, rating, comment }),
      });
      const data = (await response.json().catch(() => null)) as { ok?: boolean } | null;
      if (!response.ok || !data?.ok) {
        setError(t("feedback.err"));
        return;
      }
      setSaved(true);
    } catch {
      setError(t("feedback.err"));
    } finally {
      setBusy(false);
    }
  }

  if (!valid) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 py-12 text-sm">
        <h1 className="font-display text-3xl font-medium text-olive-deep">
          {t("feedback.title")}
        </h1>
        <p className="mt-4 border border-error/30 bg-error/10 p-4 text-error" role="alert">
          {t("feedback.invalid")}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-10 text-sm sm:py-14">
      <div>
        <h1 className="font-display text-3xl font-medium text-olive-deep sm:text-4xl">
          {t("feedback.title")}
        </h1>
        <p className="mt-2 text-muted">{t("feedback.lead")}</p>
        <p className="mt-1 text-xs uppercase tracking-[0.14em] text-muted">
          {t("feedback.order")} {reference}
        </p>
      </div>

      <form
        className="flex flex-col gap-4 border border-black/10 bg-white/40 p-4 sm:p-5"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <fieldset className="flex flex-col gap-2">
          <legend className="text-[0.7rem] uppercase tracking-[0.14em] text-olive">
            {t("feedback.rating")}
          </legend>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={rating === value}
                aria-label={t("feedback.ratingOf", { n: value })}
                disabled={busy}
                onClick={() => setRating(value)}
                className={`btn rounded-none btn-sm h-11 w-11 border text-base ${
                  rating >= value
                    ? "border-olive-deep bg-olive-deep text-white"
                    : "border-black/15 bg-white/70 text-olive-deep"
                }`}
              >
                ★
              </button>
            ))}
          </div>
          {rating > 0 ? (
            <p className="text-xs text-muted">
              {t("feedback.ratingOf", { n: rating })}
            </p>
          ) : null}
        </fieldset>

        <label className="flex flex-col gap-1 text-[0.7rem] uppercase tracking-[0.14em] text-olive">
          {t("feedback.comment")}
          <textarea
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            rows={4}
            maxLength={2000}
            disabled={busy}
            className="textarea textarea-bordered w-full rounded-none border border-olive-deep bg-ivory text-base normal-case tracking-normal text-text"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="btn rounded-none btn-sm bg-olive-deep text-xs font-light uppercase tracking-widest text-white hover:bg-forest"
          >
            {busy ? "…" : t("feedback.submit")}
          </button>
          {saved ? (
            <span className="text-xs text-muted" role="status">
              {t("feedback.ok")}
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
