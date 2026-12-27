import Link from "next/link";
import { requireAdmin } from "@/app/_lib/requireAdmin";
import { getReturnStats, listAdminReturns } from "@/app/_lib/returns";
import {
  RETURN_KIND_LABEL,
  RETURN_STATUS_LABEL,
} from "@/app/_lib/orderStatus";
import { brl } from "../../_components/adminChrome";

export const dynamic = "force-dynamic";

const STATUS_BADGE: Record<string, string> = {
  requested: "badge-warning",
  approved: "badge-info",
  rejected: "badge-error",
  received: "badge-info",
  refunded: "badge-success",
  closed: "badge-neutral",
  cancelled: "badge-neutral",
};

export default async function ReturnsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const pick = (key: string) => (Array.isArray(sp[key]) ? sp[key][0] : sp[key]) || "";
  const status = pick("status");
  const kind = pick("kind");
  const [returns, stats] = await Promise.all([
    listAdminReturns({ status, kind, limit: 300 }),
    getReturnStats(),
  ]);

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="font-[Cormorant_Garamond_Variable] text-3xl font-medium text-olive-deep sm:text-5xl">
          Devoluções e cancelamentos
        </h1>
        <p className="text-sm text-muted">
          Solicitações de clientes, aprovação, logística reversa e reembolsos pelo Mercado Pago.
        </p>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {(["requested", "approved", "received", "refunded", "rejected", "closed", "cancelled"] as const).map(
          (key) => (
            <Link
              key={key}
              href={key === "requested" ? "/returns" : `/returns?status=${key}`}
              className="border border-black/10 bg-white/50 p-3 transition-colors hover:bg-cream/60"
            >
              <p className="text-[0.68rem] uppercase tracking-[0.14em] text-muted">
                {RETURN_STATUS_LABEL[key]}
              </p>
              <p className="mt-1 font-[Cormorant_Garamond_Variable] text-3xl font-medium text-olive-deep">
                {stats[key] || 0}
              </p>
            </Link>
          ),
        )}
      </section>

      <form
        className="flex flex-col gap-3 border border-black/10 bg-white/40 p-4 text-sm sm:flex-row sm:flex-wrap sm:items-end"
        method="get"
        action="/returns"
      >
        <label className="flex w-full flex-col gap-1 text-xs uppercase tracking-wider text-muted sm:w-auto">
          Status
          <select
            className="select select-bordered select-sm w-full bg-white/80 text-sm normal-case tracking-normal text-text sm:w-auto"
            name="status"
            defaultValue={status}
          >
            <option value="">Todos</option>
            {Object.entries(RETURN_STATUS_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex w-full flex-col gap-1 text-xs uppercase tracking-wider text-muted sm:w-auto">
          Tipo
          <select
            className="select select-bordered select-sm w-full bg-white/80 text-sm normal-case tracking-normal text-text sm:w-auto"
            name="kind"
            defaultValue={kind}
          >
            <option value="">Todos</option>
            {Object.entries(RETURN_KIND_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <button
            type="submit"
            className="btn btn-sm bg-olive-deep text-xs font-light uppercase tracking-widest text-white hover:bg-forest"
          >
            Filtrar
          </button>
          <Link href="/returns" className="btn btn-ghost btn-sm text-xs uppercase tracking-widest text-muted">
            Limpar
          </Link>
        </div>
      </form>

      <p className="text-sm text-muted">{returns.length} solicitação(ões)</p>

      <div className="overflow-x-auto border border-black/10 bg-white/40">
        <table className="table table-sm w-full min-w-[900px] text-left">
          <thead>
            <tr className="text-xs uppercase tracking-wider text-muted">
              <th className="py-3 pl-4">Pedido</th>
              <th>Cliente</th>
              <th>Tipo</th>
              <th>Status</th>
              <th>Valor</th>
              <th>Solicitado em</th>
              <th className="pr-4" />
            </tr>
          </thead>
          <tbody>
            {returns.map((item) => (
              <tr key={item.id} className="border-black/10 hover:bg-cream/40">
                <td className="py-3 pl-4">
                  <Link
                    href={`/orders/${item.orderId}`}
                    className="text-olive-deep underline underline-offset-4"
                  >
                    {item.orderReference}
                  </Link>
                </td>
                <td>
                  <p>{item.orderName || "—"}</p>
                  <p className="text-xs text-muted">{item.orderEmail}</p>
                </td>
                <td>{RETURN_KIND_LABEL[item.kind] || item.kind}</td>
                <td>
                  <span className={`badge badge-sm whitespace-nowrap ${STATUS_BADGE[item.status] || "badge-ghost"}`}>
                    {RETURN_STATUS_LABEL[item.status] || item.status}
                  </span>
                </td>
                <td className="whitespace-nowrap">
                  {brl(item.approvedAmountCents ?? item.requestedAmountCents)}
                </td>
                <td className="whitespace-nowrap text-muted">
                  {new Date(item.createdAt).toLocaleString("pt-BR")}
                </td>
                <td className="pr-4 text-right">
                  <Link href={`/returns/${item.id}`} className="btn btn-ghost btn-sm text-olive-deep">
                    Abrir →
                  </Link>
                </td>
              </tr>
            ))}
            {returns.length === 0 && (
              <tr>
                <td colSpan={7} className="py-4 pl-4 text-sm text-muted">
                  Nenhuma solicitação encontrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
