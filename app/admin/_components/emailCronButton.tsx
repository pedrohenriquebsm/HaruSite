"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface RunResult {
  ok?: boolean;
  error?: string;
  processed?: number;
  sent?: number;
  retried?: number;
  failed?: number;
  cancelled?: number;
  scheduledCare?: number;
  scheduledFeedback?: number;
  recoveryStage1?: number;
  recoveryStage2?: number;
  recovered?: number;
  expired?: number;
  optedOut?: number;
}

export default function EmailCronButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function run() {
    if (!window.confirm("Processar agora os e-mails agendados e lembretes de carrinho?")) {
      return;
    }
    setBusy(true);
    setNote("");
    setError("");
    try {
      const response = await fetch("/api/admin/emails/run", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: "{}",
      });
      const data = (await response.json().catch(() => null)) as RunResult | null;
      if (!response.ok || !data?.ok) {
        setError(data?.error || "Não foi possível processar os e-mails.");
        return;
      }
      setNote(
        `Processados ${data.processed ?? 0} · enviados ${data.sent ?? 0} · falhas ${
          data.failed ?? 0
        } · carrinho 1: ${data.recoveryStage1 ?? 0} · carrinho 2: ${
          data.recoveryStage2 ?? 0
        } · cuidados: ${data.scheduledCare ?? 0} · avaliações: ${
          data.scheduledFeedback ?? 0
        }`,
      );
      router.refresh();
    } catch {
      setError("Falha de conexão com o servidor.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 sm:items-end">
      <button
        type="button"
        disabled={busy}
        onClick={() => void run()}
        className="btn btn-sm bg-olive-deep text-xs font-light uppercase tracking-widest text-white hover:bg-forest"
      >
        {busy ? "Processando…" : "Processar agora"}
      </button>
      {note ? <p className="max-w-xl text-xs text-muted sm:text-right" role="status">{note}</p> : null}
      {error ? <p className="text-xs text-error sm:text-right" role="alert">{error}</p> : null}
    </div>
  );
}
