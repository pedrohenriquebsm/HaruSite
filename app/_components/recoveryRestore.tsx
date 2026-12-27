"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/app/_components/cart/cartContext";
import { useI18n, money } from "@/app/_lib/i18n";

interface RestoredItem {
  slug: string;
  qty: number;
  title: string;
  priceCents: number;
}

export default function RecoveryRestore({ token }: { token: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const { replaceItems, openCart, openCheckout } = useCart();
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [items, setItems] = useState<RestoredItem[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(
          `/api/cart/recovery/${encodeURIComponent(token)}`,
          {
            method: "POST",
            headers: { Accept: "application/json" },
          },
        );
        const data = (await response.json().catch(() => null)) as {
          ok?: boolean;
          status?: string;
          error?: string;
          items?: RestoredItem[];
        } | null;
        if (cancelled) return;
        if (!response.ok || !data?.ok) {
          const code = String(data?.error || "");
          setError(
            code === "expired"
              ? t("recovery.expired")
              : code === "not_found"
                ? t("recovery.notFound")
                : code === "unavailable"
                  ? t("recovery.unavailable")
                  : t("recovery.err"),
          );
          setState("error");
          return;
        }
        const restored = Array.isArray(data.items) ? data.items : [];
        replaceItems(restored.map((item) => ({ slug: item.slug, qty: item.qty })));
        setItems(restored);
        setNote(data.status === "recovered" ? t("recovery.recovered") : t("recovery.ok"));
        openCart();
        setState("ready");
      } catch {
        if (cancelled) return;
        setError(t("recovery.err"));
        setState("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [openCart, replaceItems, t, token]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-10 text-sm sm:py-14">
      <div>
        <h1 className="font-display text-3xl font-medium text-olive-deep sm:text-4xl">
          {t("recovery.title")}
        </h1>
        {state === "loading" ? (
          <p className="mt-3 text-muted">{t("recovery.loading")}</p>
        ) : null}
      </div>

      {state === "error" ? (
        <div className="flex flex-col gap-3">
          <p className="border border-error/30 bg-error/10 p-4 text-error" role="alert">
            {error}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                openCart();
                router.push("/");
              }}
              className="btn rounded-none btn-outline btn-sm border-olive-deep text-xs font-light uppercase tracking-widest text-olive-deep"
            >
              {t("recovery.openCart")}
            </button>
          </div>
        </div>
      ) : null}

      {state === "ready" ? (
        <>
          <p className="border border-black/10 bg-white/40 p-4 text-muted" role="status">
            {note}
          </p>
          <div className="border border-black/10 bg-white/40 p-4">
            <h2 className="font-display text-2xl font-medium text-olive-deep">
              {t("recovery.items")}
            </h2>
            <ul className="mt-2 flex flex-col gap-1">
              {items.map((item) => (
                <li
                  key={item.slug}
                  className="flex justify-between gap-3 border-b border-black/10 py-1.5 last:border-b-0"
                >
                  <span>
                    {item.title} × {item.qty}
                  </span>
                  <span className="whitespace-nowrap">
                    {money((item.priceCents * item.qty) / 100)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openCart()}
              className="btn rounded-none btn-outline btn-sm border-olive-deep text-xs font-light uppercase tracking-widest text-olive-deep"
            >
              {t("recovery.openCart")}
            </button>
            <button
              type="button"
              onClick={() => openCheckout()}
              className="btn rounded-none btn-sm bg-olive-deep text-xs font-light uppercase tracking-widest text-white hover:bg-forest"
            >
              {t("recovery.checkout")}
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
