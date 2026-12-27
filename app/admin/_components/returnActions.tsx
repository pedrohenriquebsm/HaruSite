"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Action = "approve" | "reject" | "receive" | "refund" | "close" | "cancel";

const LABEL: Record<Action, string> = {
  approve: "Aprovar",
  reject: "Recusar",
  receive: "Marcar recebido",
  refund: "Reembolsar",
  close: "Encerrar",
  cancel: "Cancelar solicitação",
};

function brlInput(cents: number) {
  return (cents / 100).toFixed(2).replace(".", ",");
}

function parseCents(value: string) {
  const normalized = value.replace(/\./g, "").replace(",", ".").trim();
  const n = Number(normalized);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

export default function ReturnActions({
  returnId,
  kind,
  status,
  requestedAmountCents,
  approvedAmountCents,
  adminNote,
}: {
  returnId: string;
  kind: string;
  status: string;
  requestedAmountCents: number;
  approvedAmountCents: number | null;
  adminNote: string;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState(
    brlInput(approvedAmountCents ?? requestedAmountCents),
  );
  const [note, setNote] = useState(adminNote);
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const actions: Action[] = [];
  if (status === "requested") actions.push("approve", "reject", "cancel");
  if (status === "approved") {
    if (kind === "return") actions.push("receive");
    if (kind === "cancellation") actions.push("refund");
    actions.push("reject", "cancel");
  }
  if (status === "received" && kind === "return") actions.push("refund", "cancel");
  if (["refunded", "rejected", "cancelled"].includes(status)) actions.push("close");

  const needsAmount = actions.includes("approve") || actions.includes("refund");

  const promptFor = (action: Action) => {
    if (action === "approve") return "Aprovar esta solicitação?";
    if (action === "reject") return "Recusar esta solicitação?";
    if (action === "refund") return "Reembolsar o valor informado pelo Mercado Pago?";
    if (action === "cancel") return "Cancelar esta solicitação?";
    if (action === "close") return "Encerrar esta solicitação?";
    return "Confirmar recebimento do produto devolvido?";
  };

  async function run(action: Action) {
    if (!window.confirm(promptFor(action))) return;
    setError("");
    setMessage("");
    const body: Record<string, unknown> = { action, adminNote: note };
    if (needsAmount) {
      const cents = parseCents(amount);
      if (!Number.isInteger(cents) || cents < 0) {
        setError("Valor inválido.");
        return;
      }
      body.approvedAmountCents = cents;
    }
    setBusy(action);
    try {
      const response = await fetch(`/api/admin/returns/${encodeURIComponent(returnId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        detail?: string;
      } | null;
      if (!response.ok || !data?.ok) {
        setError(data?.detail || data?.error || "Não foi possível concluir a ação.");
        return;
      }
      setMessage(`${LABEL[action]}: concluído.`);
      router.refresh();
    } catch {
      setError("Falha de conexão com o servidor.");
    } finally {
      setBusy(null);
    }
  }

  if (!actions.length) return null;

  return (
    <div className="flex flex-col gap-3 border border-black/10 bg-white/50 p-4 text-sm">
      <h2 className="font-[Cormorant_Garamond_Variable] text-2xl font-medium text-olive-deep">
        Ações
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {needsAmount ? (
          <label className="flex flex-col gap-1 text-xs uppercase tracking-wider text-muted">
            {kind === "cancellation"
              ? "Valor do estorno (R$)"
              : "Valor aprovado / reembolsado (R$)"}
            <input
              className="input input-bordered input-sm w-full bg-white/80 text-sm normal-case tracking-normal text-text"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              disabled={busy !== null || kind === "cancellation"}
              title={
                kind === "cancellation"
                  ? "Cancelamento reembolsa integralmente o valor ainda não reembolsado."
                  : undefined
              }
            />
          </label>
        ) : null}
        <label className="flex flex-col gap-1 text-xs uppercase tracking-wider text-muted sm:col-span-2">
          Observação interna (enviada ao cliente em recusa)
          <textarea
            className="textarea textarea-bordered w-full bg-white/80 text-sm normal-case tracking-normal text-text"
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            disabled={busy !== null}
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <button
            key={action}
            type="button"
            disabled={busy !== null}
            onClick={() => void run(action)}
            className={`btn btn-sm text-xs font-light uppercase tracking-widest ${
              action === "refund" || action === "reject" || action === "cancel"
                ? "bg-olive-deep text-white hover:bg-forest"
                : "border-black/15 bg-white/70 text-olive-deep hover:bg-cream"
            }`}
          >
            {busy === action ? "Aguarde…" : LABEL[action]}
          </button>
        ))}
      </div>
      {error ? <p className="text-sm text-error" role="alert">{error}</p> : null}
      {message ? <p className="text-sm text-muted" role="status">{message}</p> : null}
    </div>
  );
}
