"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "../cart/cartContext";
import { useI18n } from "@/app/_lib/i18n";

export function ReorderButton({
  lines,
  label,
}: {
  lines: { slug: string; qty: number }[];
  label?: string;
}) {
  const { addItems, openCart } = useCart();
  const { t } = useI18n();
  const [note, setNote] = useState("");

  function reorder() {
    addItems(lines);
    setNote(t("account.reorderOk"));
    openCart();
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={reorder}
        className="btn rounded-none btn-sm border-olive-deep bg-olive-deep text-xs font-light uppercase tracking-widest text-white"
      >
        {label || t("account.reorder")}
      </button>
      {note ? <span className="text-xs text-muted" role="status">{note}</span> : null}
    </span>
  );
}

export function AccountLogout() {
  const { t } = useI18n();
  const { refreshAccount } = useCart();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
    } catch {
      /* sessão expira sozinha */
    }
    await refreshAccount();
    setBusy(false);
    router.refresh();
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void logout()}
      className="btn rounded-none btn-outline btn-sm border-olive-deep text-xs font-light uppercase tracking-widest text-olive-deep"
    >
      {t("account.logout")}
    </button>
  );
}

export function AccountProfileForm({
  initial,
}: {
  initial: { name: string; whatsapp: string };
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [whatsapp, setWhatsapp] = useState(initial.whatsapp);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function save() {
    setBusy(true);
    setNote("");
    try {
      const response = await fetch("/api/account", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, whatsapp }),
      });
      const data = (await response.json().catch(() => null)) as { ok?: boolean } | null;
      setNote(data?.ok ? t("account.profileSaved") : t("account.profileErr"));
      if (data?.ok) router.refresh();
    } catch {
      setNote(t("account.profileErr"));
    } finally {
      setBusy(false);
    }
  }

  const input =
    "input input-bordered input-sm h-[2.4rem] min-h-[2.4rem] w-full rounded-none border border-olive-deep bg-ivory text-base text-text";
  const label = "flex flex-col gap-1 text-[0.7rem] uppercase tracking-[0.14em] text-olive";

  return (
    <div className="flex flex-col gap-3 border-t border-black/10 pt-4">
      <h3 className="font-display text-xl font-medium text-olive-deep">{t("account.profile")}</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className={label}>
          {t("account.name")}
          <input value={name} onChange={(event) => setName(event.target.value)} className={input} />
        </label>
        <label className={label}>
          {t("account.whatsapp")}
          <input
            inputMode="tel"
            value={whatsapp}
            onChange={(event) => setWhatsapp(event.target.value)}
            className={input}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => void save()}
          className="btn rounded-none btn-outline btn-sm border-olive-deep text-xs font-light uppercase tracking-widest text-olive-deep"
        >
          {t("account.save")}
        </button>
        {note ? <span className="text-xs text-muted" role="status">{note}</span> : null}
      </div>
    </div>
  );
}
