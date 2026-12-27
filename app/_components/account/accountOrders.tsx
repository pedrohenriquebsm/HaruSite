"use client";

import Link from "next/link";
import { useI18n, money } from "@/app/_lib/i18n";
import { AccountLogout, AccountProfileForm, ReorderButton } from "./accountActions";

export interface AccountOrderSummary {
  reference: string;
  createdAt: string;
  totalCents: number;
  paymentStatus: string;
  shippingStatus: string;
  lines: { slug: string; qty: number }[];
}

const PAYMENT_KEY: Record<string, string> = {
  pending: "order.pay.pending",
  in_process: "order.pay.in_process",
  in_mediation: "order.pay.in_mediation",
  approved: "order.pay.approved",
  authorized: "order.pay.authorized",
  rejected: "order.pay.rejected",
  cancelled: "order.pay.cancelled",
  refunded: "order.pay.refunded",
  charged_back: "order.pay.charged_back",
};

const SHIPPING_KEY: Record<string, string> = {
  pending: "order.ship.pending",
  preparing: "order.ship.preparing",
  shipped: "order.ship.shipped",
  delivered: "order.ship.delivered",
  cancelled: "order.ship.cancelled",
};

export function paymentStatusLabel(
  t: (key: string) => string,
  status: string,
) {
  const key = PAYMENT_KEY[status];
  return key ? t(key) : status;
}

export function shippingStatusLabel(
  t: (key: string) => string,
  status: string,
) {
  const key = SHIPPING_KEY[status];
  return key ? t(key) : status;
}

export default function AccountOrders({
  orders,
  profile,
}: {
  orders: AccountOrderSummary[];
  profile: { name: string; whatsapp: string; email: string };
}) {
  const { t, lang } = useI18n();
  const locale = lang === "en" ? "en-US" : "pt-BR";

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-8 text-sm">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[0.7rem] uppercase tracking-[0.2em] text-muted">
            {t("account.title")}
          </p>
          <h1 className="font-display text-3xl font-medium text-olive-deep sm:text-4xl">
            {profile.name || profile.email}
          </h1>
          <p className="text-xs text-muted">{profile.email}</p>
        </div>
        <AccountLogout />
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl font-medium text-olive-deep">
          {t("account.orders")}
        </h2>
        {orders.length === 0 ? (
          <p className="border border-black/10 bg-white/40 p-4 text-sm text-muted">
            {t("account.noOrders")}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {orders.map((order) => (
              <li
                key={order.reference}
                className="flex flex-col gap-3 border border-black/10 bg-white/40 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      href={`/conta/pedidos/${encodeURIComponent(order.reference)}`}
                      className="font-medium text-olive-deep underline underline-offset-4"
                    >
                      {t("account.order")} {order.reference}
                    </Link>
                    <p className="text-xs text-muted">
                      {new Date(order.createdAt).toLocaleString(locale)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">{money(order.totalCents / 100)}</p>
                    <p className="text-xs text-muted">
                      {paymentStatusLabel(t, order.paymentStatus)} ·{" "}
                      {shippingStatusLabel(t, order.shippingStatus)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Link
                    href={`/conta/pedidos/${encodeURIComponent(order.reference)}`}
                    className="btn rounded-none btn-outline btn-sm border-olive-deep text-xs font-light uppercase tracking-widest text-olive-deep"
                  >
                    {t("account.view")}
                  </Link>
                  {order.lines.length > 0 ? <ReorderButton lines={order.lines} /> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AccountProfileForm initial={{ name: profile.name, whatsapp: profile.whatsapp }} />
    </div>
  );
}
