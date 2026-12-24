"use client";

import Link from "next/link";
import { useI18n } from "@/app/_lib/i18n";
import { CTA_LINE, KICKER, PAGE_PAD } from "@/app/_lib/uiClasses";

export default function Missed() {
  const { t } = useI18n();

  return (
    <main id="conteudo" tabIndex={-1} className={`${PAGE_PAD} flex-1 pb-[6.5rem] pt-[4.2rem] max-[900px]:pt-[2.8rem]`}>
      <header className="max-w-[44rem] pb-[2.4rem]">
        <p className={`${KICKER} reveal`}>404</p>
        <h1 className="reveal m-0 font-display text-[clamp(2.4rem,9vw,4.8rem)] font-medium leading-[1.08] tracking-[-0.015em] text-olive-deep">
          {t("notfound.text")}
        </h1>
      </header>
      <Link className={`${CTA_LINE} reveal`} href="/">
        {t("notfound.home")}
      </Link>
    </main>
  );
}
