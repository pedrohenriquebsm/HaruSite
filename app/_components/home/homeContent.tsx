"use client";

import Link from "next/link";
import { Mail } from "lucide-react";
import { asset } from "@/app/_lib/assets";
import { useI18n } from "@/app/_lib/i18n";
import Newsletter from "../newsletter/newsletter";
import ResponsiveImage, { IMAGE_WIDTHS } from "../media/responsiveImage";
import { CTA_LINE, KICKER, PAGE_PAD } from "@/app/_lib/uiClasses";

/**
 * Seções editoriais da home (marca, por que, matéria, cartas, contato).
 * O visual acompanha a V7.0; a newsletter continua conectada à API real.
 */
export default function HomeContent() {
  const { t } = useI18n();

  return (
    <>
      {/* Seção A Marca — Manifesto */}
      <section
        id="marca"
        className={`${PAGE_PAD} scroll-mt-[calc(var(--nav-h)+0.4rem)] flex flex-col items-center justify-start bg-ivory pb-[8.5rem] pt-[4.5rem] text-center transition-colors duration-[var(--theme-time)] ease-[var(--theme-ease)] max-[900px]:pb-[5.5rem] max-[900px]:pt-[2.75rem]`}
      >
        <span id="brand" className="sr-only" aria-hidden="true" />
        <p className={`${KICKER} reveal`}>{t("brand.kicker")}</p>
        <h2 className="reveal max-w-[18ch] font-display text-[clamp(2.4rem,5.6vw,4.6rem)] font-medium leading-[1.15] tracking-[-0.01em] text-olive-deep">
          {t("brand.quote")}
        </h2>
        <p className="reveal mt-8 max-w-[34rem] text-[1.05rem] font-light text-muted">
          {t("brand.lead")}
        </p>
        <figure className="reveal relative mt-[3.4rem] aspect-video w-full max-w-[min(52rem,100%)] overflow-hidden rounded-[0.95rem]">
          <ResponsiveImage
            alt={t("brand.alt")}
            src={asset("/background/marca-crina.jpg")}
            widths={IMAGE_WIDTHS.brand}
            fill
            sizes="(max-width: 900px) calc(100vw - 2.7rem), 832px"
            className="h-full w-full object-cover object-[50%_40%]"
          />
        </figure>
      </section>

      {/* Seção Por Que HARU */}
      <section
        id="porque"
        className={`${PAGE_PAD} scroll-mt-[calc(var(--nav-h)+0.4rem)] relative overflow-hidden bg-olive-deep py-[6.8rem] text-ivory transition-colors duration-[var(--theme-time)] ease-[var(--theme-ease)] max-[900px]:py-[4.4rem]`}
      >
        <p className="reveal mb-[1.12rem] text-[0.7rem] uppercase tracking-[0.28em] text-ivory/70">
          {t("why.kicker")}
        </p>
        <h2 className="reveal mb-[3.04rem] font-display text-[clamp(1.76rem,3.2vw,2.56rem)] font-medium max-[900px]:mb-[0.96rem]">
          {t("why.title")}
        </h2>
        <div className="grid grid-cols-1 gap-[clamp(1.04rem,3.2vw,2.8rem)] min-[700px]:grid-cols-3">
          {(
            [
              ["01", "why1.name", "why1.text"],
              ["02", "why2.name", "why2.text"],
              ["03", "why3.name", "why3.text"],
            ] as const
          ).map(([index, name, text]) => (
            <article key={index} className="reveal flex flex-col">
              <p className="mb-[0.88rem] text-[0.56rem] tracking-[0.22em] opacity-55 max-[900px]:mb-[0.35rem]">
                {index}
              </p>
              <h3 className="mb-[0.68rem] font-display text-[1.48rem] font-medium max-[900px]:mb-[0.24rem] max-[900px]:text-[1.16rem]">
                {t(name)}
              </h3>
              <p className="max-w-[28ch] text-[0.784rem] font-light text-ivory/80">
                {t(text)}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Seção O Hábito (Matéria preview) */}
      <section
        id="materia"
        className={`${PAGE_PAD} scroll-mt-[calc(var(--nav-h)+0.4rem)] bg-ivory py-[8.5rem] text-center transition-colors duration-[var(--theme-time)] ease-[var(--theme-ease)] max-[900px]:py-[5.5rem]`}
      >
        <p className={`${KICKER} reveal`}>{t("matter.kicker")}</p>
        <h2 className="reveal mx-auto max-w-[18ch] font-display text-[clamp(1.85rem,7vw,3.5rem)] font-medium leading-[1.15] text-olive-deep">
          {t("matter.title")}
        </h2>
        <p className="reveal mx-auto mb-8 mt-[1.15rem] max-w-[34rem] font-light text-muted">
          {t("matter.lead")}
        </p>
        <Link
          href="/microplastic"
          aria-label={t("matter.ctaAria")}
          className={`${CTA_LINE} reveal`}
        >
          {t("matter.cta")}
        </Link>
      </section>

      {/* Seção Cartas (Newsletter) */}
      <Newsletter />

      {/* Seção Contato */}
      <section
        id="contato"
        className={`${PAGE_PAD} scroll-mt-[calc(var(--nav-h)+0.4rem)] relative isolate flex min-h-[min(34rem,72svh)] flex-col items-center justify-center overflow-hidden bg-forest py-[6.5rem] text-center text-ivory max-[900px]:py-[5.5rem]`}
      >
        <span id="contact" className="sr-only" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
          <ResponsiveImage
            alt=""
            src={asset("/background/contact-horses.jpg")}
            widths={IMAGE_WIDTHS.hero}
            fill
            sizes="100vw"
            className="h-full w-full object-cover object-[50%_58%]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-forest/45 via-forest/60 to-forest/70" />
        </div>

        <h2 className="reveal relative z-10 font-display text-[clamp(2.2rem,4vw,3.4rem)] font-medium leading-tight text-ivory [text-shadow:0_1px_18px_rgba(26,36,24,0.55)]">
          {t("contact.title")}
        </h2>
        <p className="reveal relative z-10 mx-auto mt-[1.1rem] max-w-[32rem] font-light text-ivory/90 [text-shadow:0_1px_14px_rgba(26,36,24,0.5)]">
          {t("contact.text")}
        </p>
        <nav
          className="reveal relative z-10 mx-auto mt-8 flex max-w-[22rem] flex-wrap items-center justify-center gap-x-[1.4rem] gap-y-[0.2rem] min-[701px]:max-w-none min-[701px]:gap-x-[1.85rem] min-[701px]:gap-y-[0.35rem]"
          aria-label={t("contact.ways")}
        >
          <a
            className="inline-flex min-h-[1.7rem] items-center justify-center gap-[0.42rem] border-b border-transparent px-0 pb-[0.28rem] pt-[0.15rem] text-[0.7rem] uppercase tracking-[0.18em] text-ivory [text-shadow:0_1px_12px_rgba(26,36,24,0.45)] transition-colors hover:border-ivory/70 focus-visible:border-ivory/70"
            href="mailto:suporte@harunaturais.com.br"
            aria-label={t("contact.emailAria")}
          >
            <Mail className="h-[1.12rem] w-[1.12rem] shrink-0" aria-hidden="true" />
            <span>{t("contact.email")}</span>
          </a>
          <a
            className="inline-flex min-h-[1.7rem] items-center justify-center gap-[0.42rem] border-b border-transparent px-0 pb-[0.28rem] pt-[0.15rem] text-[0.7rem] uppercase tracking-[0.18em] text-ivory [text-shadow:0_1px_12px_rgba(26,36,24,0.45)] transition-colors hover:border-ivory/70 focus-visible:border-ivory/70"
            href="https://www.instagram.com/harunaturais/"
            rel="noopener noreferrer"
            target="_blank"
            aria-label={t("contact.ig")}
          >
            <svg
              className="h-[1.12rem] w-[1.12rem] shrink-0 fill-current"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M12 2.2c3.2 0 3.6 0 4.9.1 3.3.1 4.8 1.7 4.9 4.9.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.9c-.1 3.2-1.6 4.8-4.9 4.9-1.3.1-1.6.1-4.9.1s-3.6 0-4.8-.1c-3.3-.1-4.9-1.7-5-4.9C2 15.6 2 15.3 2 12s0-3.6.1-4.8C2.2 4 3.8 2.4 7.1 2.3 8.4 2.2 8.7 2.2 12 2.2m0-2.2C8.7 0 8.3 0 7 .1 2.7.3.3 2.7.1 7.1 0 8.3 0 8.7 0 12s0 3.7.1 4.9c.2 4.4 2.6 6.8 7 7C8.3 24 8.7 24 12 24s3.7 0 4.9-.1c4.4-.2 6.8-2.6 7-7 .1-1.2.1-1.6.1-4.9s0-3.7-.1-4.9c-.2-4.4-2.6-6.8-7-7C15.7 0 15.3 0 12 0z" />
              <path d="M12 5.8A6.2 6.2 0 1 0 18.2 12 6.2 6.2 0 0 0 12 5.8zm0 10.2A4 4 0 1 1 16 12a4 4 0 0 1-4 4z" />
              <circle cx="18.4" cy="5.6" r="1.4" />
            </svg>
            <span>Instagram</span>
          </a>
          <a
            className="inline-flex min-h-[1.7rem] items-center justify-center gap-[0.42rem] border-b border-transparent px-0 pb-[0.28rem] pt-[0.15rem] text-[0.7rem] uppercase tracking-[0.18em] text-ivory [text-shadow:0_1px_12px_rgba(26,36,24,0.45)] transition-colors hover:border-ivory/70 focus-visible:border-ivory/70"
            href="https://wa.me/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("contact.wa")}
          >
            <svg
              className="h-[1.12rem] w-[1.12rem] shrink-0 fill-current"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M12.04 2C6.5 2 2.03 6.45 2.03 12c0 1.77.46 3.45 1.28 4.91L2 22l5.25-1.38A9.93 9.93 0 0 0 12.04 22C17.57 22 22 17.55 22 12S17.57 2 12.04 2zm0 18.2c-1.64 0-3.22-.48-4.56-1.33l-.33-.2-3.12.82.83-3.04-.21-.33A8.18 8.18 0 0 1 3.84 12c0-4.5 3.68-8.16 8.2-8.16 4.51 0 8.2 3.66 8.2 8.16 0 4.51-3.69 8.2-8.2 8.2zm4.46-5.8c-.3-.1-1.6-.8-1.8-.9-.2-.1-.4-.1-.6.1-.2.3-.7.9-.8 1-.1.2-.3.2-.6.1-1.6-.8-2.6-1.4-3.7-3.2-.3-.5.3-.4.8-1.5.1-.2 0-.4 0-.5-.1-.1-.6-1.4-.8-1.9-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.8 2.8 4.4 3.8 1.6.6 2.2.7 3 .4.5-.2 1.4-.6 1.6-1.2.2-.6.2-1.1.1-1.2 0-.1-.2-.2-.5-.3z" />
            </svg>
            <span>WhatsApp</span>
          </a>
        </nav>
      </section>
    </>
  );
}
