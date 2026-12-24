"use client";

import Link from "next/link";
import { asset } from "@/app/_lib/assets";
import { useI18n } from "@/app/_lib/i18n";
import { CTA_LINE, KICKER, PAGE_COLUMN_42, PAGE_COLUMN_44, PAGE_PAD } from "@/app/_lib/uiClasses";
import EssayReel from "../essayReel/essayReel";

export default function EssayContent() {
  const { t } = useI18n();

  const reelCorpo = [
    { src: asset("/background/materia-01-1.jpg"), altKey: "essay.01.alt" },
    { src: asset("/background/materia-01-2.jpg"), altKey: "essay.01.alt2" },
    { src: asset("/background/materia-01-3.jpg"), altKey: "essay.01.alt3" },
    { src: asset("/background/materia-01-4.jpg"), altKey: "essay.01.alt4" },
  ];

  const reelTerra = [
    { src: asset("/background/materia-02-1.jpg"), altKey: "essay.02.alt" },
    { src: asset("/background/materia-02-2.jpg"), altKey: "essay.02.alt2" },
    { src: asset("/background/materia-02-3.jpg"), altKey: "essay.02.alt3" },
    { src: asset("/background/materia-02-4.jpg"), altKey: "essay.02.alt4" },
  ];

  const reelMateria = [
    { src: asset("/background/materia-03-1.jpg"), altKey: "essay.03.alt" },
    { src: asset("/background/materia-03-2.jpg"), altKey: "essay.03.alt2" },
    { src: asset("/background/materia-03-3.jpg"), altKey: "essay.03.alt3" },
    { src: asset("/background/materia-03-4.jpg"), altKey: "essay.03.alt4" },
  ];

  const blocks = [
    {
      id: "corpo",
      kicker: "essay.01.kicker",
      title: "essay.01.title",
      paragraphs: ["essay.01.p1", "essay.01.p2", "essay.01.p3"],
      images: reelCorpo,
      alt: false,
      cream: false,
    },
    {
      id: "terra",
      kicker: "essay.02.kicker",
      title: "essay.02.title",
      paragraphs: ["essay.02.p1", "essay.02.p2", "essay.02.p3"],
      images: reelTerra,
      alt: true,
      cream: true,
    },
    {
      id: "materia",
      kicker: "essay.03.kicker",
      title: "essay.03.title",
      paragraphs: [
        "essay.03.p1",
        "essay.03.p2",
        "essay.03.p3",
        "essay.03.p4",
      ],
      images: reelMateria,
      alt: false,
      cream: false,
    },
  ];

  return (
    <main
      id="conteudo"
      tabIndex={-1}
      className="relative isolate bg-ivory font-news text-text transition-colors duration-[var(--theme-time)] ease-[var(--theme-ease)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat opacity-[0.34] mix-blend-multiply [filter:brightness(1.08)] kraft:opacity-[0.7] kraft:[filter:sepia(0.72)_saturate(0.62)_brightness(0.58)]"
        style={{ backgroundImage: `url("${asset("/background/paper-crumpled.jpg")}")` }}
      />
      {/* Cabeçalho da Matéria */}
      <header className={`${PAGE_COLUMN_44} pb-[2.4rem] pt-[4.2rem] max-[900px]:pt-[2.8rem]`}>
        <p className={`${KICKER} reveal font-news`}>{t("essay.kicker")}</p>
        <h1 className="reveal m-0 font-news text-[clamp(2rem,8vw,4.4rem)] font-medium leading-[1.12] tracking-[-0.015em] text-olive-deep">
          {t("essay.h1")}
        </h1>
        <p className="reveal m-0 mt-[1.35rem] max-w-[36rem] font-news text-[1.08rem] font-normal leading-[1.65] text-muted">
          {t("essay.lead")}
        </p>
      </header>

      <article>
        {blocks.map((block) => (
          <section
            key={block.id}
            className={`${PAGE_PAD} grid gap-[2.4rem] bg-transparent py-[5.5rem] max-[900px]:py-[3.4rem] min-[900px]:grid-cols-[1.05fr_0.95fr] min-[900px]:items-center min-[900px]:gap-x-[3.4rem]`}
          >
            <div
              className={`min-w-0 ${block.alt ? "min-[900px]:order-2" : ""}`}
            >
              <EssayReel images={block.images} priority={block.id === "corpo"} />
            </div>
            <div
              className={`max-w-[38rem] ${
                block.alt ? "min-[900px]:order-1" : ""
              }`}
            >
              <p className={`${KICKER} reveal font-news`}>{t(block.kicker)}</p>
              <h2 className="reveal m-0 mb-[1.15rem] font-news text-[clamp(1.9rem,3.4vw,2.8rem)] font-medium leading-[1.2] text-olive-deep">
                {t(block.title)}
              </h2>
              {block.paragraphs.map((key) => (
                <p
                  key={key}
                  className="reveal m-0 mb-4 font-news text-[1.08rem] font-normal leading-[1.65] text-text last:mb-0"
                >
                  {t(key)}
                </p>
              ))}
            </div>
          </section>
        ))}
      </article>

      <aside className={`${PAGE_COLUMN_42} pb-4 pt-[3.5rem]`}>
        <p className="m-0 text-[0.78rem] font-light leading-[1.55] text-muted">
          {t("essay.notes")}
        </p>
      </aside>

      <div className={`${PAGE_PAD} pb-[6.5rem] pt-8 text-center`}>
        <Link className={`${CTA_LINE} reveal`} href="/#loja">
          {t("essay.cta")}
        </Link>
      </div>
    </main>
  );
}
