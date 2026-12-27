import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/app/_lib/requireAdmin";
import { findAdminReturnById } from "@/app/_lib/returns";
import { findOrderById } from "@/app/_lib/store";
import { listRefundsForOrder } from "@/app/_lib/refunds";
import {
  REFUND_STATUS_LABEL,
  RETURN_KIND_LABEL,
  RETURN_STATUS_LABEL,
} from "@/app/_lib/orderStatus";
import ReturnActions from "../../../_components/returnActions";
import {
  PAYMENT_LABEL,
  SHIPPING_LABEL,
  brl,
  paymentBadge,
  shippingBadge,
} from "../../../_components/adminChrome";

export const dynamic = "force-dynamic";

const REASON_LABEL: Record<string, string> = {
  dontNeed: "Não precisa mais",
  defect: "Defeito",
  wrong: "Produto errado",
  other: "Outro",
  customer_cancel: "Cancelamento pelo cliente",
};

export default async function AdminReturnDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const item = await findAdminReturnById(id);
  if (!item) notFound();
  const order = await findOrderById(item.orderId);
  const refunds = await listRefundsForOrder(item.orderId);

  return (
    <>
      <Link href="/returns" className="btn btn-ghost btn-sm -ml-3 w-fit text-xs uppercase tracking-widest text-muted">
        ← Voltar às devoluções
      </Link>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-[Cormorant_Garamond_Variable] text-3xl font-medium text-olive-deep sm:text-5xl">
            {RETURN_KIND_LABEL[item.kind] || item.kind}
          </h1>
          <span className="badge badge-sm badge-ghost whitespace-nowrap">
            {RETURN_STATUS_LABEL[item.status] || item.status}
          </span>
          <span className="badge badge-sm badge-ghost whitespace-nowrap">
            {new Date(item.createdAt).toLocaleString("pt-BR")}
          </span>
        </div>
        <p className="text-sm text-muted">
          Pedido{" "}
          <Link href={`/orders/${item.orderId}`} className="text-olive-deep underline underline-offset-4">
            {item.orderReference}
          </Link>
          {order ? (
            <>
              {" · "}
              <span className={paymentBadge(order.paymentStatus)}>
                {PAYMENT_LABEL[order.paymentStatus] || order.paymentStatus}
              </span>{" "}
              <span className={shippingBadge(order.shippingStatus)}>
                {SHIPPING_LABEL[order.shippingStatus] || order.shippingStatus}
              </span>
            </>
          ) : null}
        </p>
      </div>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2 border border-black/10 bg-white/40 p-4 text-sm sm:p-5">
          <h2 className="font-[Cormorant_Garamond_Variable] text-2xl font-medium text-olive-deep">
            Cliente e pedido
          </h2>
          <p className="font-medium">{item.orderName || "—"}</p>
          <p>{item.orderEmail}</p>
          <p>Total do pedido: {brl(item.orderTotalCents)}</p>
          <p>Já reembolsado: {brl(item.orderRefundedCents)}</p>
          {order?.deliveredAt ? (
            <p className="text-muted">Entregue em {new Date(order.deliveredAt).toLocaleString("pt-BR")}</p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2 border border-black/10 bg-white/40 p-4 text-sm sm:p-5">
          <h2 className="font-[Cormorant_Garamond_Variable] text-2xl font-medium text-olive-deep">
            Solicitação
          </h2>
          <p>Motivo: {REASON_LABEL[item.reason] || item.reason || "—"}</p>
          <p>Valor solicitado: {brl(item.requestedAmountCents)}</p>
          <p>
            Valor aprovado:{" "}
            {item.approvedAmountCents != null ? brl(item.approvedAmountCents) : "—"}
          </p>
          {item.details ? <p className="text-muted">{item.details}</p> : null}
          {item.returnTracking ? (
            <p>
              Código de devolução:{" "}
              <span className="break-all font-medium">{item.returnTracking}</span>
            </p>
          ) : null}
          {item.adminNote ? <p className="text-muted">Observação: {item.adminNote}</p> : null}
        </div>
      </section>

      <section className="border border-black/10 bg-white/40 p-4 text-sm sm:p-5">
        <h2 className="font-[Cormorant_Garamond_Variable] text-2xl font-medium text-olive-deep">
          Itens
        </h2>
        <ul className="mt-2 flex flex-col gap-1">
          {item.items.map((line) => (
            <li key={line.id} className="flex justify-between gap-3 border-b border-black/10 py-1.5">
              <span>
                {line.title} × {line.quantity}
              </span>
              <span className="whitespace-nowrap">{brl(line.unitPriceCents * line.quantity)}</span>
            </li>
          ))}
          {item.items.length === 0 ? <li className="text-muted">Nenhum item registrado.</li> : null}
        </ul>
      </section>

      <ReturnActions
        returnId={item.id}
        kind={item.kind}
        status={item.status}
        requestedAmountCents={item.requestedAmountCents}
        approvedAmountCents={item.approvedAmountCents}
        adminNote={item.adminNote}
      />

      <section className="border border-black/10 bg-white/40 p-4 text-sm sm:p-5">
        <h2 className="font-[Cormorant_Garamond_Variable] text-2xl font-medium text-olive-deep">
          Reembolsos do pedido
        </h2>
        {refunds.length ? (
          <div className="mt-2 overflow-x-auto">
            <table className="table table-sm w-full min-w-[700px] text-left">
              <thead>
                <tr className="text-xs uppercase tracking-wider text-muted">
                  <th className="py-2">Data</th>
                  <th>Valor</th>
                  <th>Status</th>
                  <th>Motivo</th>
                  <th>Mercado Pago</th>
                </tr>
              </thead>
              <tbody>
                {refunds.map((refund) => (
                  <tr key={refund.id} className="border-black/10">
                    <td className="py-2 whitespace-nowrap text-muted">
                      {new Date(refund.createdAt).toLocaleString("pt-BR")}
                    </td>
                    <td className="whitespace-nowrap">{brl(refund.amountCents)}</td>
                    <td>{REFUND_STATUS_LABEL[refund.status] || refund.status}</td>
                    <td>{refund.reason || "—"}</td>
                    <td className="text-xs text-muted">
                      {refund.mpRefundId ? `ID ${refund.mpRefundId}` : ""}
                      {refund.error ? ` ${refund.error}` : ""}
                      {!refund.mpRefundId && !refund.error ? "—" : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-2 text-muted">Nenhum reembolso registrado.</p>
        )}
      </section>
    </>
  );
}
