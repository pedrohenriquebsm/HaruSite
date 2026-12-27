"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export interface CouponView {
  id: string;
  code: string;
  description: string;
  kind: string;
  value: number;
  minSubtotalCents: number;
  maxDiscountCents: number | null;
  startsAt: string;
  endsAt: string;
  usageLimit: number | null;
  usageLimitPerCustomer: number | null;
  firstOrderOnly: boolean;
  usedCount: number;
  active: boolean;
}

export interface RedemptionView {
  id: string;
  order_id: string;
  email: string;
  code: string;
  discount_cents: number;
  status: string;
  created_at: string;
}

const KIND_LABEL: Record<string, string> = {
  percent: "Percentual",
  fixed: "Valor fixo",
  free_shipping: "Frete grátis",
};

function brl(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function isoToLocalInput(value: string) {
  if (!value) return "";
  try {
    const date = new Date(value);
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 16);
  } catch {
    return "";
  }
}

function inputToIso(value: string) {
  if (!value) return "";
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : "";
}

interface FormState {
  id: string;
  code: string;
  description: string;
  kind: string;
  value: string;
  minSubtotal: string;
  maxDiscount: string;
  startsAt: string;
  endsAt: string;
  usageLimit: string;
  usageLimitPerCustomer: string;
  firstOrderOnly: boolean;
  active: boolean;
}

const emptyForm: FormState = {
  id: "",
  code: "",
  description: "",
  kind: "percent",
  value: "10",
  minSubtotal: "0",
  maxDiscount: "",
  startsAt: "",
  endsAt: "",
  usageLimit: "",
  usageLimitPerCustomer: "",
  firstOrderOnly: false,
  active: true,
};

function formFromCoupon(coupon: CouponView): FormState {
  return {
    id: coupon.id,
    code: coupon.code,
    description: coupon.description,
    kind: coupon.kind,
    value: coupon.kind === "fixed" ? (coupon.value / 100).toString() : coupon.value.toString(),
    minSubtotal: (coupon.minSubtotalCents / 100).toString(),
    maxDiscount: coupon.maxDiscountCents != null ? (coupon.maxDiscountCents / 100).toString() : "",
    startsAt: isoToLocalInput(coupon.startsAt),
    endsAt: isoToLocalInput(coupon.endsAt),
    usageLimit: coupon.usageLimit != null ? String(coupon.usageLimit) : "",
    usageLimitPerCustomer:
      coupon.usageLimitPerCustomer != null ? String(coupon.usageLimitPerCustomer) : "",
    firstOrderOnly: coupon.firstOrderOnly,
    active: coupon.active,
  };
}

const INPUT =
  "input input-bordered input-sm h-9 min-h-9 w-full bg-white/80 text-sm normal-case tracking-normal text-text";
const LABEL = "flex flex-col gap-1 text-xs uppercase tracking-wider text-muted";

export default function CouponsManager({
  coupons,
  redemptions,
  thresholdCents: initialThreshold,
}: {
  coupons: CouponView[];
  redemptions: RedemptionView[];
  thresholdCents: number | null;
}) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [threshold, setThreshold] = useState(
    initialThreshold != null ? (initialThreshold / 100).toString() : "",
  );
  const [note, setNote] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function notify(message: string, isError = false) {
    setError(isError);
    setNote(message);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    notify("");
    const kind = form.kind;
    const value =
      kind === "percent"
        ? Math.round(Number(form.value) || 0)
        : kind === "fixed"
          ? Math.round((Number(form.value) || 0) * 100)
          : 0;
    const body = {
      code: form.code,
      description: form.description,
      kind,
      value,
      minSubtotalCents: Math.round((Number(form.minSubtotal) || 0) * 100),
      maxDiscountCents: form.maxDiscount.trim()
        ? Math.round((Number(form.maxDiscount) || 0) * 100)
        : null,
      startsAt: inputToIso(form.startsAt),
      endsAt: inputToIso(form.endsAt),
      usageLimit: form.usageLimit.trim() ? Number(form.usageLimit) : null,
      usageLimitPerCustomer: form.usageLimitPerCustomer.trim()
        ? Number(form.usageLimitPerCustomer)
        : null,
      firstOrderOnly: form.firstOrderOnly,
      active: form.active,
    };
    try {
      const response = await fetch(form.id ? `/api/admin/coupons/${form.id}` : "/api/admin/coupons", {
        method: form.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; detail?: string; error?: string }
        | null;
      if (!response.ok || !data?.ok) {
        notify(data?.detail || data?.error || "Não foi possível salvar o cupom.", true);
        return;
      }
      setForm(emptyForm);
      notify("Cupom salvo.");
      router.refresh();
    } catch {
      notify("Falha de conexão.", true);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Excluir este cupom?")) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/coupons/${id}`, { method: "DELETE" });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; detail?: string }
        | null;
      if (!response.ok || !data?.ok) {
        notify(data?.detail || "Não foi possível excluir.", true);
        return;
      }
      notify("Cupom excluído.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function saveThreshold() {
    setBusy(true);
    notify("");
    try {
      const response = await fetch("/api/admin/coupons/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          thresholdCents: threshold.trim()
            ? Math.round((Number(threshold) || 0) * 100)
            : null,
        }),
      });
      const data = (await response.json().catch(() => null)) as { ok?: boolean; detail?: string } | null;
      if (!response.ok || !data?.ok) {
        notify(data?.detail || "Não foi possível salvar.", true);
        return;
      }
      notify("Limite de frete grátis atualizado.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 text-sm">
      <section className="flex flex-col gap-3 border border-black/10 bg-white/40 p-4 sm:p-5">
        <h2 className="font-[Cormorant_Garamond_Variable] text-2xl font-medium text-olive-deep">
          Frete grátis automático
        </h2>
        <p className="text-xs text-muted">
          A partir deste subtotal de produtos o frete é grátis. Deixe vazio para desativar.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <label className={`${LABEL} max-w-[180px]`}>
            Subtotal mínimo (R$)
            <input
              className={INPUT}
              inputMode="decimal"
              value={threshold}
              onChange={(event) => setThreshold(event.target.value)}
              placeholder="ex.: 150"
            />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() => void saveThreshold()}
            className="btn btn-sm bg-olive-deep text-xs font-light uppercase tracking-widest text-white hover:bg-forest"
          >
            Salvar
          </button>
        </div>
      </section>

      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3 border border-black/10 bg-white/40 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-[Cormorant_Garamond_Variable] text-2xl font-medium text-olive-deep">
            {form.id ? "Editar cupom" : "Novo cupom"}
          </h2>
          {form.id ? (
            <button
              type="button"
              className="btn btn-ghost btn-xs text-xs uppercase tracking-widest text-muted"
              onClick={() => setForm(emptyForm)}
            >
              Cancelar edição
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className={LABEL}>
            Código
            <input className={INPUT} value={form.code} onChange={(e) => set("code", e.target.value.toUpperCase())} required />
          </label>
          <label className={LABEL}>
            Tipo
            <select className={INPUT} value={form.kind} onChange={(e) => set("kind", e.target.value)}>
              {Object.entries(KIND_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className={LABEL}>
            {form.kind === "fixed" ? "Valor (R$)" : form.kind === "percent" ? "Percentual (%)" : "Valor (ignorado)"}
            <input
              className={INPUT}
              inputMode="decimal"
              value={form.value}
              disabled={form.kind === "free_shipping"}
              onChange={(e) => set("value", e.target.value)}
            />
          </label>
          <label className={LABEL}>
            Descrição
            <input className={INPUT} value={form.description} onChange={(e) => set("description", e.target.value)} />
          </label>
          <label className={LABEL}>
            Pedido mínimo (R$)
            <input className={INPUT} inputMode="decimal" value={form.minSubtotal} onChange={(e) => set("minSubtotal", e.target.value)} />
          </label>
          <label className={LABEL}>
            Desconto máximo (R$)
            <input className={INPUT} inputMode="decimal" value={form.maxDiscount} onChange={(e) => set("maxDiscount", e.target.value)} placeholder="sem limite" />
          </label>
          <label className={LABEL}>
            Início
            <input className={INPUT} type="datetime-local" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} />
          </label>
          <label className={LABEL}>
            Fim
            <input className={INPUT} type="datetime-local" value={form.endsAt} onChange={(e) => set("endsAt", e.target.value)} />
          </label>
          <label className={LABEL}>
            Limite total de usos
            <input className={INPUT} inputMode="numeric" value={form.usageLimit} onChange={(e) => set("usageLimit", e.target.value)} placeholder="ilimitado" />
          </label>
          <label className={LABEL}>
            Limite por cliente
            <input className={INPUT} inputMode="numeric" value={form.usageLimitPerCustomer} onChange={(e) => set("usageLimitPerCustomer", e.target.value)} placeholder="ilimitado" />
          </label>
          <label className="flex items-center gap-2 pt-5 text-xs uppercase tracking-wider text-muted">
            <input type="checkbox" className="checkbox checkbox-sm" checked={form.firstOrderOnly} onChange={(e) => set("firstOrderOnly", e.target.checked)} />
            Só primeiro pedido
          </label>
          <label className="flex items-center gap-2 pt-5 text-xs uppercase tracking-wider text-muted">
            <input type="checkbox" className="checkbox checkbox-sm" checked={form.active} onChange={(e) => set("active", e.target.checked)} />
            Ativo
          </label>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="btn btn-sm bg-olive-deep text-xs font-light uppercase tracking-widest text-white hover:bg-forest"
          >
            {form.id ? "Salvar alterações" : "Criar cupom"}
          </button>
        </div>
        {note ? (
          <p role={error ? "alert" : "status"} className={error ? "text-xs text-error" : "text-xs text-muted"}>
            {note}
          </p>
        ) : null}
      </form>

      <div className="overflow-x-auto border border-black/10 bg-white/40">
        <table className="table table-sm w-full min-w-[860px] text-left">
          <thead>
            <tr className="text-xs uppercase tracking-wider text-muted">
              <th className="py-3 pl-4">Cupom</th>
              <th>Tipo</th>
              <th>Regras</th>
              <th className="text-right">Usos</th>
              <th>Status</th>
              <th className="pr-4">Ações</th>
            </tr>
          </thead>
          <tbody>
            {coupons.map((coupon) => (
              <tr key={coupon.id} className="border-black/10 align-top">
                <td className="py-3 pl-4">
                  <span className="font-medium text-olive-deep">{coupon.code}</span>
                  {coupon.description ? <span className="block text-xs text-muted">{coupon.description}</span> : null}
                </td>
                <td className="whitespace-nowrap">
                  {KIND_LABEL[coupon.kind] || coupon.kind}
                  {coupon.kind === "percent"
                    ? ` · ${coupon.value}%`
                    : coupon.kind === "fixed"
                      ? ` · ${brl(coupon.value)}`
                      : ""}
                </td>
                <td className="text-xs text-muted">
                  {coupon.minSubtotalCents > 0 ? <span className="block">mín. {brl(coupon.minSubtotalCents)}</span> : null}
                  {coupon.maxDiscountCents != null ? <span className="block">máx. {brl(coupon.maxDiscountCents)}</span> : null}
                  {coupon.firstOrderOnly ? <span className="block">só 1º pedido</span> : null}
                  {coupon.usageLimitPerCustomer != null ? <span className="block">{coupon.usageLimitPerCustomer}/cliente</span> : null}
                  {coupon.startsAt ? <span className="block">de {new Date(coupon.startsAt).toLocaleString("pt-BR")}</span> : null}
                  {coupon.endsAt ? <span className="block">até {new Date(coupon.endsAt).toLocaleString("pt-BR")}</span> : null}
                </td>
                <td className="whitespace-nowrap text-right">
                  {coupon.usedCount}
                  {coupon.usageLimit != null ? ` / ${coupon.usageLimit}` : ""}
                </td>
                <td>
                  <span className={`badge badge-sm ${coupon.active ? "badge-success" : "badge-neutral"}`}>
                    {coupon.active ? "ativo" : "inativo"}
                  </span>
                </td>
                <td className="whitespace-nowrap pr-4">
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs text-xs uppercase tracking-widest text-olive-deep"
                    onClick={() => setForm(formFromCoupon(coupon))}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs text-xs uppercase tracking-widest text-error"
                    disabled={busy}
                    onClick={() => void remove(coupon.id)}
                  >
                    Excluir
                  </button>
                </td>
              </tr>
            ))}
            {coupons.length === 0 && (
              <tr>
                <td colSpan={6} className="py-4 pl-4 text-muted">Nenhum cupom cadastrado.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="font-[Cormorant_Garamond_Variable] text-2xl font-medium text-olive-deep">
          Últimos resgates
        </h2>
        <div className="overflow-x-auto border border-black/10 bg-white/40">
          <table className="table table-sm w-full min-w-[620px] text-left">
            <thead>
              <tr className="text-xs uppercase tracking-wider text-muted">
                <th className="py-2 pl-4">Quando</th>
                <th>Cupom</th>
                <th>E-mail</th>
                <th>Status</th>
                <th className="text-right pr-4">Desconto</th>
              </tr>
            </thead>
            <tbody>
              {redemptions.map((row) => (
                <tr key={row.id} className="border-black/10">
                  <td className="py-2 pl-4 text-xs text-muted">{new Date(row.created_at).toLocaleString("pt-BR")}</td>
                  <td>{row.code}</td>
                  <td className="text-xs">{row.email}</td>
                  <td className="text-xs">{row.status}</td>
                  <td className="pr-4 text-right">{brl(row.discount_cents)}</td>
                </tr>
              ))}
              {redemptions.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-3 pl-4 text-muted">Nenhum resgate ainda.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
