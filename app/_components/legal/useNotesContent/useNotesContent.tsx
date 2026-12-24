"use client";

import { ChevronDown } from "lucide-react";
import { useI18n } from "@/app/_lib/i18n";
import { KICKER, PAGE_COLUMN_44 } from "@/app/_lib/uiClasses";

const QUESTIONS = ["use.q1", "use.q2", "use.q3", "use.q4", "use.q5", "use.q6"];
const ANSWERS = [
  "use.a1p1",
  "use.a2p1",
  "use.a3p1",
  "use.a4p1",
  "use.a5p1",
  "use.a6p1",
];

export default function UseNotesContent() {
  const { t } = useI18n();

  return (
    <main id="conteudo" tabIndex={-1}>
      <header className={`${PAGE_COLUMN_44} pb-[2.4rem] pt-[4.2rem] max-[900px]:pb-[1.5rem] max-[900px]:pt-[2.8rem]`}>
        <p className={`${KICKER} reveal`}>{t("use.kicker")}</p>
        <h1 className="reveal m-0 font-display text-[clamp(2rem,8vw,4.4rem)] font-medium leading-[1.12] tracking-[-0.015em] text-olive-deep">
          {t("use.h1")}
        </h1>
        <p className="reveal m-0 mt-[1.35rem] max-w-[36rem] text-[1.08rem] font-light text-muted">
          {t("use.lead")}
        </p>
      </header>

      <section className={`${PAGE_COLUMN_44} pb-[6.5rem] pt-[0.4rem]`}>
        {QUESTIONS.map((question, index) => (
          <details
            key={question}
            className="reveal group border-t border-olive-deep/[0.08] last:border-b"
          >
            <summary className="flex cursor-pointer list-none items-baseline justify-between gap-[1.2rem] py-[1.35rem] font-display text-[clamp(1.35rem,2.4vw,1.75rem)] font-medium leading-[1.25] text-olive-deep [&::-webkit-details-marker]:hidden">
              <span>{t(question)}</span>
              <ChevronDown
                className="mt-[0.35rem] h-[1.05rem] w-[1.05rem] shrink-0 text-olive transition-transform duration-300 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="pr-[1.8rem] pb-[1.55rem]">
              <p className="m-0 text-[1.02rem] font-light leading-relaxed text-text">
                {t(ANSWERS[index])}
              </p>
            </div>
          </details>
        ))}
      </section>
    </main>
  );
}
