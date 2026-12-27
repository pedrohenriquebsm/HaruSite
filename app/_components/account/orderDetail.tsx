"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n, money } from "@/app/_lib/i18n";
import { eventTypeKey, type OrderLineView, type OrderAddressView, type TimelineEntry } from "@/app/_lib/orderView";
import { ReorderButton } from "./accountActions";
import { paymentStatusLabel, shippingStatusLabel } from "./accountOrders";

export interface OrderReturnView {
  id: string;
  kind: string;
  status: string;
  reason: string;
  details: string;
  requestedAmountCents: number;
  approvedAmountCents: number | null;
  returnTracking: string;
  adminNote: string;
  createdAt: string;
}

const RETURN_REASONS = ["dontNeed", "defect", "wrong", "other"];

function returnErrorKey(code: unknown) {
  switch (String(code || "")) {
    case "return_not_allowed":
      return "order.return.notAllowed";
    case "return_items":
      return "order.return.itemsErr";
    case "return_amount":
      return "order.return.amountErr";
    default:
      return "order.return.err";
  }
}

function itemKey(item: OrderLineView, index: number) {
  return item.id || `item-${index}`;
}

export default function OrderDetailView({
  reference,
  createdAt,
  totalCents,
  subtotalCents,
  discountCents,
  shippingCents,
  coupon,
  paymentStatus,
  shippingStatus,
  shippingName,
  items,
  address,
  timeline,
  shipment,
  lines,
  returns = [],
  canCancel = false,
  canReturn = false,
  eligibilityNote = "",
  returnWindowDays = 7,
}: {
  reference: string;
  createdAt: string;
  totalCents: number;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  coupon: string;
  paymentStatus: string;
  shippingStatus: string;
  shippingName: string;
  items: OrderLineView[];
  address: OrderAddressView;
  timeline: TimelineEntry[];
  shipment: { status: string; tracking: string } | null;
  lines: { slug: string; qty: number }[];
  returns?: OrderReturnView[];
  canCancel?: boolean;
  canReturn?: boolean;
  eligibilityNote?: string;
  returnWindowDays?: number;
}) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const locale = lang === "en" ? "en-US" : "pt-BR";
  const [cancelOpen, setCancelOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [reason, setReason] = useState("dontNeed");
  const [details, setDetails] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    items.forEach((item, index) => {
      initial[itemKey(item, index)] = Math.max(1, Math.floor(Number(item.quantity) || 1));
    });
    return initial;
  });
  const [trackingDraft, setTrackingDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const returnItems = useMemo(
    () =>
      items
        .map((item, index) => {
          const key = itemKey(item, index);
          const max = Math.max(1, Math.floor(Number(item.quantity) || 1));
          const qty = Math.max(0, Math.min(max, Math.floor(quantities[key] ?? 0)));
          return { id: String(item.id || ""), key, qty, max };
        })
        .filter((item) => item.id),
    [items, quantities],
  );

  const endpoint = `/api/account/orders/${encodeURIComponent(reference)}/returns`;

  const submitCancel = useCallback(async () => {
    setBusy("cancel");
    setNote("");
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ kind: "cancellation", reason: "customer_cancel" }),
      });
      const data = ((await response.json().catch(() => null)) ?? {}) as {
        ok?: boolean;
        error?: string;
      };
      if (!response.ok || !data.ok) {
        setError(t("order.cancel.err"));
        return;
      }
      setCancelOpen(false);
      setNote(t("order.cancel.ok"));
      router.refresh();
    } catch {
      setError(t("order.cancel.err"));
    } finally {
      setBusy("");
    }
  }, [endpoint, router, t]);

  const submitReturn = useCallback(async () => {
    const selected = returnItems
      .filter((item) => item.qty > 0)
      .map((item) => ({ id: item.id, quantity: item.qty }));
    if (selected.length === 0) {
      setError(t("order.return.itemsErr"));
      setNote("");
      return;
    }
    setBusy("return");
    setNote("");
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ kind: "return", reason, details, items: selected }),
      });
      const data = ((await response.json().catch(() => null)) ?? {}) as {
        ok?: boolean;
        error?: string;
      };
      if (!response.ok || !data.ok) {
        setError(t(returnErrorKey(data.error)));
        return;
      }
      setReturnOpen(false);
      setDetails("");
      setReason("dontNeed");
      setNote(t("order.return.ok"));
      router.refresh();
    } catch {
      setError(t("order.return.err"));
    } finally {
      setBusy("");
    }
  }, [details, endpoint, reason, returnItems, router, t]);

  const saveTracking = useCallback(
    async (returnId: string) => {
      setBusy(`tracking:${returnId}`);
      setNote("");
      setError("");
      try {
        const response = await fetch(endpoint, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            returnId,
            returnTracking: trackingDraft[returnId] ?? "",
          }),
        });
        const data = ((await response.json().catch(() => null)) ?? {}) as {
          ok?: boolean;
          error?: string;
        };
        if (!response.ok || !data.ok) {
          setError(t(returnErrorKey(data.error)));
          return;
        }
        setNote(t("order.return.trackingSaved"));
        router.refresh();
      } catch {
        setError(t("order.return.err"));
      } finally {
        setBusy("");
      }
    },
    [endpoint, router, t, trackingDraft],
  );

  const reasonKey = (value: string) =>
    value === "customer_cancel" ? "order.return.reason.customerCancel" : `order.return.reason.${value}`;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-8 text-sm">
      <div>
        <Link
          href="/conta"
          className="text-xs uppercase tracking-[0.16em] text-muted transition-colors hover:text-olive-deep"
        >
          ← {t("account.orders")}
        </Link>
        <h1 className="mt-2 font-display text-3xl font-medium text-olive-deep sm:text-4xl">
          {t("account.order")} {reference}
        </h1>
        <p className="text-xs text-muted">
          {new Date(createdAt).toLocaleString(locale)} ·{" "}
          {paymentStatusLabel(t, paymentStatus)} · {shippingStatusLabel(t, shippingStatus)}
        </p>
      </div>

      <section className="border border-black/10 bg-white/40 p-4">
        <h2 className="font-display text-2xl font-medium text-olive-deep">{t("account.items")}</h2>
        <ul className="mt-2 flex flex-col gap-1">
          {items.map((item, index) => (
            <li key={`${item.id}-${index}`} className="flex justify-between gap-3 border-b border-black/10 py-1.5">
              <span>
                {item.title} × {item.quantity}
              </span>
              <span className="whitespace-nowrap">
                {item.unit_price != null
                  ? money(Math.round(item.unit_price * 100) * (item.quantity || 1) / 100)
                  : ""}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-col gap-1">
          <p className="flex justify-between">
            <span>{t("cart.subtotal")}</span>
            <span>{money(subtotalCents / 100)}</span>
          </p>
          {discountCents > 0 ? (
            <p className="flex justify-between">
              <span>
                {t("check.discount")}
                {coupon ? ` (${coupon})` : ""}
              </span>
              <span>-{money(discountCents / 100)}</span>
            </p>
          ) : null}
          <p className="flex justify-between">
            <span>
              {t("product.ship")}
              {shippingName ? ` · ${shippingName}` : ""}
            </span>
            <span>{money(shippingCents / 100)}</span>
          </p>
          <p className="flex justify-between font-medium text-olive-deep">
            <span>{t("check.total")}</span>
            <span>{money(totalCents / 100)}</span>
          </p>
        </div>
        {lines.length > 0 ? (
          <div className="mt-4">
            <ReorderButton lines={lines} />
          </div>
        ) : null}
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="border border-black/10 bg-white/40 p-4">
          <h2 className="font-display text-2xl font-medium text-olive-deep">{t("account.address")}</h2>
          <p className="mt-2">{address.street} {address.number}{address.complement ? `, ${address.complement}` : ""}</p>
          <p className="text-muted">
            {address.district} · {address.city}/{address.uf} · {address.cep}
          </p>
        </div>
        <div className="border border-black/10 bg-white/40 p-4">
          <h2 className="font-display text-2xl font-medium text-olive-deep">{t("account.tracking")}</h2>
          {shipment?.tracking ? (
            <a
              href={`https://www.melhorrastreio.com.br/rastreio/${encodeURIComponent(shipment.tracking)}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block break-all text-olive-deep underline underline-offset-4"
            >
              {t("account.trackingLink")}: {shipment.tracking}
            </a>
          ) : (
            <p className="mt-2 text-muted">{t("account.trackingNone")}</p>
          )}
          <p className="mt-2 text-xs text-muted">{shippingStatusLabel(t, shippingStatus)}</p>
        </div>
      </section>

      {canCancel || canReturn || eligibilityNote ? (
        <section id="order-actions" className="flex flex-col gap-3 border border-black/10 bg-white/40 p-4">
          <h2 className="font-display text-2xl font-medium text-olive-deep">
            {t("order.return.sectionTitle")}
          </h2>
          {eligibilityNote ? (
            <p className="text-xs text-muted">
              {t(eligibilityNote, { days: returnWindowDays })}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {canCancel ? (
              <button
                type="button"
                disabled={busy !== ""}
                onClick={() => {
                  setCancelOpen((open) => !open);
                  setReturnOpen(false);
                  setError("");
                  setNote("");
                }}
                className="btn rounded-none btn-outline btn-sm border-olive-deep text-xs font-light uppercase tracking-widest text-olive-deep"
              >
                {t("order.cancel.action")}
              </button>
            ) : null}
            {canReturn ? (
              <button
                type="button"
                disabled={busy !== ""}
                onClick={() => {
                  setReturnOpen((open) => !open);
                  setCancelOpen(false);
                  setError("");
                  setNote("");
                }}
                className="btn rounded-none btn-outline btn-sm border-olive-deep text-xs font-light uppercase tracking-widest text-olive-deep"
              >
                {t("order.return.action")}
              </button>
            ) : null}
          </div>

          {cancelOpen && canCancel ? (
            <div className="flex flex-col gap-3 border border-black/10 bg-white/60 p-3">
              <p className="font-medium">{t("order.cancel.title")}</p>
              <p className="text-xs text-muted">{t("order.return.cancellationNote")}</p>
              <p className="text-xs text-muted">{t("order.cancel.confirm")}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy !== ""}
                  onClick={() => void submitCancel()}
                  className="btn rounded-none btn-sm bg-olive-deep text-xs font-light uppercase tracking-widest text-white"
                >
                  {busy === "cancel" ? "…" : t("order.cancel.action")}
                </button>
                <button
                  type="button"
                  disabled={busy !== ""}
                  onClick={() => setCancelOpen(false)}
                  className="btn rounded-none btn-ghost btn-sm text-xs uppercase tracking-widest"
                >
                  {t("order.return.cancelBtn")}
                </button>
              </div>
            </div>
          ) : null}

          {returnOpen && canReturn ? (
            <div className="flex flex-col gap-3 border border-black/10 bg-white/60 p-3">
              <p className="font-medium">{t("order.return.title")}</p>
              <ul className="flex flex-col gap-2">
                {returnItems.map((item) => {
                  const source = items.find((row, rowIndex) => itemKey(row, rowIndex) === item.key);
                  return (
                    <li key={item.key} className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-2">
                      <span>
                        {source?.title} <span className="text-xs text-muted">× {source?.quantity}</span>
                      </span>
                      <label className="flex items-center gap-2 text-xs text-muted">
                        {t("order.return.qty")}
                        <input
                          type="number"
                          min={0}
                          max={item.max}
                          value={item.qty}
                          onChange={(event) =>
                            setQuantities((prev) => ({
                              ...prev,
                              [item.key]: Math.max(0, Math.min(item.max, Math.floor(Number(event.target.value) || 0))),
                            }))
                          }
                          className="input input-bordered input-sm h-8 min-h-8 w-20 rounded-none border border-olive-deep bg-ivory text-center text-base text-text"
                        />
                      </label>
                    </li>
                  );
                })}
              </ul>
              <label className="flex flex-col gap-1 text-xs uppercase tracking-wider text-muted">
                {t("order.return.reason")}
                <select
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  className="select select-bordered select-sm w-full rounded-none border border-olive-deep bg-ivory text-sm normal-case tracking-normal text-text"
                >
                  {RETURN_REASONS.map((value) => (
                    <option key={value} value={value}>
                      {t(`order.return.reason.${value}`)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs uppercase tracking-wider text-muted">
                {t("order.return.details")}
                <textarea
                  value={details}
                  onChange={(event) => setDetails(event.target.value)}
                  rows={3}
                  maxLength={1000}
                  className="textarea textarea-bordered w-full rounded-none border border-olive-deep bg-ivory text-base text-text"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy !== ""}
                  onClick={() => void submitReturn()}
                  className="btn rounded-none btn-sm bg-olive-deep text-xs font-light uppercase tracking-widest text-white"
                >
                  {busy === "return" ? "…" : t("order.return.submit")}
                </button>
                <button
                  type="button"
                  disabled={busy !== ""}
                  onClick={() => setReturnOpen(false)}
                  className="btn rounded-none btn-ghost btn-sm text-xs uppercase tracking-widest"
                >
                  {t("order.return.cancelBtn")}
                </button>
              </div>
            </div>
          ) : null}

          {error ? (
            <p className="border border-error/30 bg-error/10 px-3 py-2 text-xs text-error" role="alert">
              {error}
            </p>
          ) : null}
          {note ? (
            <p className="border border-black/10 bg-black/5 px-3 py-2 text-xs text-muted" role="status">
              {note}
            </p>
          ) : null}
        </section>
      ) : null}

      {returns.length > 0 ? (
        <section className="border border-black/10 bg-white/40 p-4">
          <h2 className="font-display text-2xl font-medium text-olive-deep">{t("order.return.requests")}</h2>
          <ul className="mt-2 flex flex-col gap-3">
            {returns.map((item) => {
              const canTrack = item.kind === "return" && ["approved", "received"].includes(item.status);
              return (
                <li key={item.id} className="flex flex-col gap-1 border-b border-black/10 pb-3 last:border-b-0 last:pb-0">
                  <p>
                    <span className="font-medium">{t(`order.return.kind.${item.kind}`)}</span> ·{" "}
                    {t(`order.return.status.${item.status}`)}
                  </p>
                  {item.reason ? (
                    <p className="text-xs text-muted">
                      {t(reasonKey(item.reason))}
                      {item.details ? ` — ${item.details}` : ""}
                    </p>
                  ) : null}
                  <p className="text-xs text-muted">
                    {t("order.return.amount", {
                      value: money((item.approvedAmountCents ?? item.requestedAmountCents) / 100),
                    })}
                  </p>
                  {item.returnTracking ? (
                    <p className="text-xs text-muted">{t("order.return.tracking")}: {item.returnTracking}</p>
                  ) : null}
                  {item.adminNote ? <p className="text-xs text-muted">{item.adminNote}</p> : null}
                  {canTrack ? (
                    <div className="mt-2 flex flex-wrap items-end gap-2">
                      <label className="flex flex-1 flex-col gap-1 text-xs uppercase tracking-wider text-muted">
                        {t("order.return.tracking")}
                        <input
                          value={trackingDraft[item.id] ?? item.returnTracking}
                          onChange={(event) =>
                            setTrackingDraft((prev) => ({ ...prev, [item.id]: event.target.value }))
                          }
                          maxLength={120}
                          className="input input-bordered input-sm h-9 min-h-9 w-full rounded-none border border-olive-deep bg-ivory text-base text-text"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={busy !== ""}
                        onClick={() => void saveTracking(item.id)}
                        className="btn rounded-none btn-outline btn-sm border-olive-deep text-xs font-light uppercase tracking-widest text-olive-deep"
                      >
                        {busy === `tracking:${item.id}` ? "…" : t("order.return.saveTracking")}
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="border border-black/10 bg-white/40 p-4">
        <h2 className="font-display text-2xl font-medium text-olive-deep">{t("account.timeline")}</h2>
        <ol className="mt-3 flex flex-col gap-3">
          {timeline.map((entry) => (
            <li key={entry.key} className="border-l border-olive-deep/30 pl-3">
              <p className="text-xs text-muted">{new Date(entry.at).toLocaleString(locale)}</p>
              <p className="font-medium text-olive-deep">
                {t(eventTypeKey(entry.type))}
                {entry.type === "payment_status" ? ` · ${paymentStatusLabel(t, entry.message.split(" ")[0])}` : ""}
                {entry.type === "shipping_status" ? ` · ${shippingStatusLabel(t, entry.message)}` : ""}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
