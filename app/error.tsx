"use client";

import { useI18n } from "./_lib/i18n";
import { CTA_LINE, KICKER, PAGE_PAD } from "./_lib/uiClasses";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useI18n();

  return (
    <main id="conteudo" tabIndex={-1} className={`${PAGE_PAD} pb-[6.5rem] pt-[calc(var(--nav-h)+4.2rem)] max-[900px]:pt-[calc(var(--nav-h)+2.8rem)]`}>
      <header className="max-w-[44rem] pb-[2.4rem]">
        <p className={`${KICKER} reveal`}>{t("error.kicker")}</p>
        <h1 className="reveal m-0 font-display text-[clamp(2.2rem,8vw,4.4rem)] font-medium leading-[1.12] tracking-[-0.015em] text-olive-deep">
          {t("error.title")}
        </h1>
        <p className="reveal m-0 mt-[1.35rem] max-w-[36rem] text-[1.08rem] font-light text-muted">
          {t("error.text")}
        </p>
      </header>
      <button type="button" className={`${CTA_LINE} reveal`} onClick={reset}>
        {t("error.retry")}
      </button>
    </main>
  );
}
