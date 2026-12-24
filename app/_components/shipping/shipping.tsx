"use client";

import { useState, type FormEvent } from "react";
import { useI18n } from "@/app/_lib/i18n";
import { moneyBr, quoteFrete, type FreteRate } from "@/app/_lib/frete";
import { CTA_SOLID } from "@/app/_lib/uiClasses";

const maskCep = (value: string) =>
  value
    .replace(/\D/g, "")
    .slice(0, 8)
    .replace(/^(\d{5})(\d)/, "$1-$2");

interface Result {
  error?: string;
  city?: string;
  uf?: string;
  rates?: FreteRate[];
}

export default function Shipping({ slug }: { slug: string }) {
  const { t } = useI18n();
  const [cep, setCep] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  const [loading, setLoading] = useState(false);
  const [live, setLive] = useState(false);

  async function lookup(cepDigits: string) {
    let located = false;
    setLoading(true);
    try {
      const response = await fetch(`/api/postal/${cepDigits}`);
      if (response.status === 404) throw new Error("miss");
      if (!response.ok) throw new Error("network");
      const data = (await response.json()) as { ok?: boolean; city?: string; state?: string };
      if (!data?.ok) throw new Error("network");
      const uf = String(data.state || "").toUpperCase();
      located = true;
      const quote = await quoteFrete(cepDigits, uf, [{ slug, qty: 1 }]);
      setLive(quote.live);
      setResult(
        quote.rates.length
          ? { city: data.city || "", uf, rates: quote.rates }
          : { error: "ship.none" },
      );
    } catch (error) {
      setResult({
        error:
          error instanceof Error && error.message === "miss"
            ? "product.cepMiss"
            : located
              ? "ship.err"
              : "product.cepNet",
      });
    } finally {
      setLoading(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) {
      setResult({ error: "product.cepErr" });
      return;
    }
    setResult(null);
    void lookup(digits);
  }

  return (
    <section className="max-w-none">
      <h2 className="m-0 text-[0.72rem] font-normal uppercase tracking-[0.16em] text-olive">
        {t("product.ship")}
      </h2>
      <form className="flex flex-col" onSubmit={submit} noValidate>
        <label htmlFor="cepInput" className="sr-only">
          {t("product.cep")}
        </label>
        <span className="mt-[0.45rem] flex items-stretch gap-[0.5rem]">
          <input
            id="cepInput"
            name="cep"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={9}
            value={cep}
            onChange={(event) => setCep(maskCep(event.target.value))}
            placeholder={t("product.cepPh")}
            className="h-[2.55rem] min-h-[2.55rem] min-w-0 flex-1 border border-olive-deep bg-ivory px-[0.85rem] text-[16px] tracking-[0.12em] text-text placeholder:text-muted/70 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-olive-deep"
          />
          <button
            type="submit"
            disabled={loading}
            className={`${CTA_SOLID} h-[2.55rem] min-h-[2.55rem] shrink-0 px-[1.05rem] text-[0.72rem] leading-none tracking-[0.18em] text-ivory uppercase disabled:opacity-60`}
          >
            {t("product.cepGo")}
          </button>
        </span>
      </form>

      {loading && (
        <p className="m-0 mt-[0.85rem] text-[0.82rem] font-light text-muted">
          {t("ship.loading")}
        </p>
      )}

      {result?.error && (
        <p className="m-0 mt-[0.85rem] text-sm font-light text-muted">
          {t(result.error)}
        </p>
      )}

      {result?.rates && (
        <>
          <p className="m-0 mt-[0.95rem] text-[0.92rem] text-olive-deep">
            {t("product.cepWhere", { city: result.city ?? "", uf: result.uf ?? "" })}
          </p>
          <ul className="m-0 mt-[0.85rem] max-w-[28rem] list-none p-0">
            {result.rates.map((rate) => (
              <li
                key={rate.id}
                className="grid grid-cols-[4.6rem_1fr_auto] items-baseline gap-[0.7rem] border-b border-olive-deep/[0.14] py-[0.8rem] first:border-t max-[900px]:grid-cols-1 max-[900px]:gap-[0.25rem]"
              >
                <span className="text-[0.72rem] uppercase tracking-[0.16em] text-olive-deep">
                  {rate.name}
                </span>
                <span className="text-[0.9rem] font-light text-muted">
                  {t("product.daysRange", { a: rate.min, b: rate.max })}
                </span>
                <span className="text-[0.92rem] text-olive-deep">
                  {moneyBr(rate.price)}
                </span>
              </li>
            ))}
          </ul>
          <p className="m-0 mt-[0.85rem] max-w-[32rem] text-[0.82rem] font-light text-muted">
            {t(live ? "ship.note" : "product.shipNote")}
          </p>
        </>
      )}
    </section>
  );
}
