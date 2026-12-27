import type { Metadata } from "next";
import AccountLogin from "@/app/_components/account/accountLogin";
import AccountOrders, { type AccountOrderSummary } from "@/app/_components/account/accountOrders";
import { currentCustomerSession } from "@/app/_lib/customerSession";
import { reorderLines } from "@/app/_lib/orderView";
import { safeNextPath } from "@/app/_lib/site";
import { listOrdersForCustomerPage } from "@/app/_lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "HARU — Sua conta",
  description: "Histórico de pedidos, rastreio e dados da conta HARU.",
  robots: { index: false, follow: false },
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await currentCustomerSession().catch(() => null);
  const sp = await searchParams;
  const rawNext = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const next = safeNextPath(rawNext) || "/conta";
  if (!session) {
    return (
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <AccountLogin next={next} />
      </main>
    );
  }
  const rawPage = Array.isArray(sp.page) ? sp.page[0] : sp.page;
  const page = Math.max(1, Number.parseInt(rawPage || "1", 10) || 1);
  const customer = session.customer;
  const result = await listOrdersForCustomerPage({
    customerId: customer.id,
    email: customer.email,
    page,
    pageSize: 10,
  });
  const orders: AccountOrderSummary[] = result.orders.map((order) => ({
    reference: order.reference,
    createdAt: order.createdAt,
    totalCents: order.totalCents,
    paymentStatus: order.paymentStatus,
    shippingStatus: order.shippingStatus,
    lines: reorderLines(order),
  }));
  return (
    <main className="w-full">
      <AccountOrders
        orders={orders}
        profile={{
          name: customer.name,
          whatsapp: customer.whatsapp,
          email: customer.email,
        }}
      />
    </main>
  );
}
