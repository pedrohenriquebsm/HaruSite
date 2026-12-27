import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import OrderDetailView, { type OrderReturnView } from "@/app/_components/account/orderDetail";
import { currentCustomerSession } from "@/app/_lib/customerSession";
import { listOrderEvents } from "@/app/_lib/orderEvents";
import {
  buildOrderTimeline,
  parseOrderAddress,
  parseOrderItems,
  reorderLines,
} from "@/app/_lib/orderView";
import {
  RETURN_WINDOW_DAYS,
  listOrderReturns,
  returnEligibility,
} from "@/app/_lib/returns";
import { findOrderForCustomer, findPublicShipment } from "@/app/_lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "HARU — Pedido",
  robots: { index: false, follow: false },
};

export default async function AccountOrderPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;
  const session = await currentCustomerSession().catch(() => null);
  if (!session) {
    redirect(`/conta?next=${encodeURIComponent(`/conta/pedidos/${reference}`)}`);
  }
  const order = await findOrderForCustomer(
    reference,
    session.customer.id,
    session.customer.email,
  );
  if (!order) notFound();
  const [events, shipment, orderReturns] = await Promise.all([
    listOrderEvents(order.id).catch(() => []),
    findPublicShipment(order.reference).catch(() => null),
    listOrderReturns(order.id).catch(() => []),
  ]);
  const eligibility = returnEligibility(order, orderReturns);
  const returns: OrderReturnView[] = orderReturns.map((item) => ({
    id: item.id,
    kind: item.kind,
    status: item.status,
    reason: item.reason,
    details: item.details,
    requestedAmountCents: item.requestedAmountCents,
    approvedAmountCents: item.approvedAmountCents,
    returnTracking: item.returnTracking,
    adminNote: item.adminNote,
    createdAt: item.createdAt,
  }));
  return (
    <main className="w-full">
      <OrderDetailView
        reference={order.reference}
        createdAt={order.createdAt}
        totalCents={order.totalCents}
        subtotalCents={order.subtotalCents}
        discountCents={order.discountCents}
        shippingCents={order.shippingCents}
        coupon={order.coupon}
        paymentStatus={order.paymentStatus}
        shippingStatus={order.shippingStatus}
        shippingName={order.shippingName}
        items={parseOrderItems(order)}
        address={parseOrderAddress(order)}
        timeline={buildOrderTimeline(order, events)}
        shipment={shipment}
        lines={reorderLines(order)}
        returns={returns}
        canCancel={eligibility.canCancel}
        canReturn={eligibility.canReturn}
        eligibilityNote={eligibility.eligibilityNote}
        returnWindowDays={RETURN_WINDOW_DAYS}
      />
    </main>
  );
}
