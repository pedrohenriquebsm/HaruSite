import Link from "next/link";
import { requireAdmin } from "@/app/_lib/requireAdmin";
import {
  getEmailStats,
  listRecentDeliveries,
} from "@/app/_lib/emailJobs";
import {
  countOptOuts,
  listOptOuts,
} from "@/app/_lib/emailPrefs";
import {
  getRecoveryStats,
  listRecoveries,
} from "@/app/_lib/cartRecovery";
import {
  getFeedbackStats,
  listFeedback,
} from "@/app/_lib/feedback";
import EmailCronButton from "../../_components/emailCronButton";
import { brl } from "../../_components/adminChrome";

export const dynamic = "force-dynamic";

const DELIVERY_BADGE: Record<string, string> = {
  pending: "badge-warning",
  sending: "badge-info",
  sent: "badge-success",
  failed: "badge-error",
  cancelled: "badge-neutral",
};

const RECOVERY_BADGE: Record<string, string> = {
  active: "badge-info",
  recovered: "badge-success",
  expired: "badge-neutral",
  opted_out: "badge-warning",
};

const RECOVERY_STATUS_LABEL: Record<string, string> = {
  active: "Ativa",
  recovered: "Recuperada",
  expired: "Expirada",
  opted_out: "Descadastrada",
};

export default async function EmailsPage() {
  await requireAdmin();
  const [
    deliveries,
    emailStats,
    optOuts,
    optOutTotal,
    recoveryStats,
    recoveries,
    feedbacks,
    feedbackStats,
  ] = await Promise.all([
    listRecentDeliveries(200),
    getEmailStats(),
    listOptOuts(200),
    countOptOuts(),
    getRecoveryStats(),
    listRecoveries(100),
    listFeedback(100),
    getFeedbackStats(),
  ]);

  const cards: { label: string; value: string | number }[] = [
    { label: "E-mails enviados", value: emailStats.sent || 0 },
    { label: "Pendentes", value: emailStats.pending || 0 },
    { label: "Falhas", value: emailStats.failed || 0 },
    { label: "Cancelados", value: emailStats.cancelled || 0 },
    { label: "Carrinhos ativos", value: recoveryStats.active },
    { label: "Carrinhos recuperados", value: recoveryStats.recovered },
    { label: "Lembretes enviados", value: recoveryStats.stage1Sent + recoveryStats.stage2Sent },
    { label: "Descadastros", value: optOutTotal },
    { label: "Avaliações", value: feedbackStats.count },
    { label: "Nota média", value: feedbackStats.count ? feedbackStats.average.toFixed(1) : "—" },
  ];

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="font-[Cormorant_Garamond_Variable] text-3xl font-medium text-olive-deep sm:text-5xl">
            E-mails, carrinhos e avaliações
          </h1>
          <p className="text-sm text-muted">
            Log de entregas, recuperação de carrinho, preferências, descadastros e feedback pós-compra.
          </p>
        </div>
        <EmailCronButton />
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((card) => (
          <div key={card.label} className="border border-black/10 bg-white/50 p-3">
            <p className="text-[0.66rem] uppercase tracking-[0.14em] text-muted">
              {card.label}
            </p>
            <p className="mt-1 font-[Cormorant_Garamond_Variable] text-3xl font-medium text-olive-deep">
              {card.value}
            </p>
          </div>
        ))}
      </section>

      <section className="border border-black/10 bg-white/40 p-4 text-sm sm:p-5">
        <h2 className="font-[Cormorant_Garamond_Variable] text-2xl font-medium text-olive-deep">
          Entregas recentes
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="table table-sm w-full min-w-[900px] text-left">
            <thead>
              <tr className="text-xs uppercase tracking-wider text-muted">
                <th className="py-2">Tipo</th>
                <th>Categoria</th>
                <th>Destinatário</th>
                <th>Status</th>
                <th>Agendado</th>
                <th>Enviado</th>
                <th>Tentativas</th>
                <th>Erro</th>
              </tr>
            </thead>
            <tbody>
              {deliveries.map((delivery) => (
                <tr key={delivery.id} className="border-black/10">
                  <td className="py-2 whitespace-nowrap">{delivery.kind}</td>
                  <td>{delivery.category}</td>
                  <td className="max-w-[200px] truncate" title={delivery.email}>
                    {delivery.email}
                  </td>
                  <td>
                    <span className={`badge badge-sm whitespace-nowrap ${DELIVERY_BADGE[delivery.status] || "badge-ghost"}`}>
                      {delivery.status}
                    </span>
                  </td>
                  <td className="whitespace-nowrap text-xs text-muted">
                    {new Date(delivery.scheduledFor).toLocaleString("pt-BR")}
                  </td>
                  <td className="whitespace-nowrap text-xs text-muted">
                    {delivery.sentAt ? new Date(delivery.sentAt).toLocaleString("pt-BR") : "—"}
                  </td>
                  <td>{delivery.attempts}</td>
                  <td className="max-w-[240px] truncate text-xs text-muted" title={delivery.lastError}>
                    {delivery.lastError || "—"}
                  </td>
                </tr>
              ))}
              {deliveries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-3 text-muted">
                    Nenhuma entrega registrada.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className="border border-black/10 bg-white/40 p-4 text-sm sm:p-5">
        <h2 className="font-[Cormorant_Garamond_Variable] text-2xl font-medium text-olive-deep">
          Recuperação de carrinho
        </h2>
        <p className="mt-1 text-xs text-muted">
          {recoveryStats.opened} carrinho(s) recuperado(s) tiveram o link aberto · {recoveryStats.expired} expirado(s) · {recoveryStats.optedOut} descadastrado(s)
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="table table-sm w-full min-w-[820px] text-left">
            <thead>
              <tr className="text-xs uppercase tracking-wider text-muted">
                <th className="py-2">E-mail</th>
                <th>Status</th>
                <th>Itens</th>
                <th>Subtotal</th>
                <th>Última atividade</th>
                <th>Lembretes</th>
                <th>Aberto</th>
              </tr>
            </thead>
            <tbody>
              {recoveries.map((recovery) => (
                <tr key={recovery.id} className="border-black/10">
                  <td className="py-2">
                    <p>{recovery.email}</p>
                    {recovery.recoveredOrderId ? (
                      <Link
                        href={`/orders/${recovery.recoveredOrderId}`}
                        className="text-xs text-olive-deep underline underline-offset-4"
                      >
                        Ver pedido
                      </Link>
                    ) : null}
                  </td>
                  <td>
                    <span className={`badge badge-sm whitespace-nowrap ${RECOVERY_BADGE[recovery.status] || "badge-ghost"}`}>
                      {RECOVERY_STATUS_LABEL[recovery.status] || recovery.status}
                    </span>
                  </td>
                  <td>
                    {recovery.items.reduce((sum, item) => sum + item.qty, 0)}
                  </td>
                  <td className="whitespace-nowrap">{brl(recovery.subtotalCents)}</td>
                  <td className="whitespace-nowrap text-xs text-muted">
                    {new Date(recovery.lastActivityAt).toLocaleString("pt-BR")}
                  </td>
                  <td className="whitespace-nowrap text-xs text-muted">
                    {recovery.stage1SentAt ? "1º enviado" : "1º pendente"}
                    {" · "}
                    {recovery.stage2SentAt ? "2º enviado" : "2º pendente"}
                  </td>
                  <td className="whitespace-nowrap text-xs text-muted">
                    {recovery.openedAt ? new Date(recovery.openedAt).toLocaleString("pt-BR") : "—"}
                  </td>
                </tr>
              ))}
              {recoveries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-3 text-muted">
                    Nenhum carrinho salvo para recuperação.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="border border-black/10 bg-white/40 p-4 text-sm sm:p-5">
          <h2 className="font-[Cormorant_Garamond_Variable] text-2xl font-medium text-olive-deep">
            Avaliações pós-compra
          </h2>
          <ul className="mt-3 flex flex-col gap-3">
            {feedbacks.map((item) => (
              <li key={item.id} className="border-b border-black/10 pb-3 last:border-b-0 last:pb-0">
                <p>
                  <span className="font-medium text-olive-deep">{item.rating}/5</span>{" "}
                  ·{" "}
                  <Link
                    href={`/orders/${item.orderId}`}
                    className="text-olive-deep underline underline-offset-4"
                  >
                    {item.orderReference}
                  </Link>{" "}
                  · {item.orderName || item.orderEmail}
                </p>
                {item.comment ? <p className="mt-1 text-muted">{item.comment}</p> : null}
                <p className="mt-1 text-xs text-muted">
                  {new Date(item.updatedAt).toLocaleString("pt-BR")}
                </p>
              </li>
            ))}
            {feedbacks.length === 0 ? (
              <li className="text-muted">Nenhuma avaliação recebida.</li>
            ) : null}
          </ul>
        </div>

        <div className="border border-black/10 bg-white/40 p-4 text-sm sm:p-5">
          <h2 className="font-[Cormorant_Garamond_Variable] text-2xl font-medium text-olive-deep">
            Descadastros de e-mail
          </h2>
          <p className="mt-1 text-xs text-muted">
            {optOutTotal} e-mail(s) sem cuidados, avaliações e lembretes de carrinho. E-mails transacionais de pedido continuam.
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {optOuts.map((item) => (
              <li key={item.email} className="flex items-center justify-between gap-3 border-b border-black/10 pb-2 text-xs">
                <span className="break-all">{item.email}</span>
                <span className="whitespace-nowrap text-muted">
                  {new Date(item.createdAt).toLocaleString("pt-BR")}
                </span>
              </li>
            ))}
            {optOuts.length === 0 ? (
              <li className="text-muted">Nenhum descadastro registrado.</li>
            ) : null}
          </ul>
        </div>
      </section>
    </>
  );
}
