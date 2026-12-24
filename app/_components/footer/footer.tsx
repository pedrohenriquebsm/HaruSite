"use client";

import Link from "next/link";
import HeaderNavButtons from "../header/headerNavButtons";
import LanguageToggle from "../languageToggle/languageToggle";
import { asset } from "@/app/_lib/assets";
import { useI18n } from "@/app/_lib/i18n";
import { PAGE_PAD } from "@/app/_lib/uiClasses";

export default function Footer() {
  const { t } = useI18n();

  return (
    <footer className={`${PAGE_PAD} grid min-h-[var(--nav-h)] grid-cols-[1fr_auto_1fr] items-center gap-x-[clamp(0.9rem,3vw,2rem)] gap-y-[0.9rem] border-t border-olive-deep/10 pb-[max(1.15rem,env(safe-area-inset-bottom,0px))] pt-4 text-[clamp(0.68rem,0.4rem+0.9vw,0.78rem)] tracking-[0.08em] text-muted transition-colors duration-[var(--theme-time)] ease-[var(--theme-ease)] max-[900px]:flex max-[900px]:flex-col max-[900px]:gap-[1.1rem] max-[900px]:pb-[max(1.7rem,calc(env(safe-area-inset-bottom,0px)+0.9rem))] max-[900px]:text-center min-[901px]:max-[1100px]:gap-x-[0.9rem]`}>
      {/* Brand */}
      <Link
        href="/#top"
        className="inline-flex items-center gap-[0.7rem] justify-self-start font-display text-[clamp(1rem,0.7rem+1.2vw,1.12rem)] leading-none tracking-[0.24em] text-olive-deep max-[900px]:justify-center"
      >
        <span
          className="block h-[clamp(2.6rem,7vw,3.4rem)] w-[clamp(2.2rem,6vw,2.85rem)] shrink-0 bg-olive [transition:background-color_var(--theme-time)_var(--theme-ease)]"
          aria-hidden="true"
          style={{
            WebkitMaskImage: `url("${asset("/logos/logo-olive.png")}")`,
            maskImage: `url("${asset("/logos/logo-olive.png")}")`,
            WebkitMaskPosition: "center",
            maskPosition: "center",
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
            WebkitMaskSize: "contain",
            maskSize: "contain",
          }}
        />
        HARU
      </Link>

      {/* Links de navegação */}
      <nav
        aria-label={t("footer.nav")}
        className="flex min-w-0 max-w-full flex-wrap items-center justify-center justify-self-center gap-x-[clamp(0.7rem,2.2vw,1.5rem)] gap-y-[0.55rem] text-center uppercase leading-[1.35] tracking-[clamp(0.04em,0.35vw,0.16em)] max-[900px]:w-full max-[900px]:max-w-[26rem] max-[900px]:gap-x-0 max-[900px]:gap-y-[0.15rem] max-[900px]:tracking-[0.07em] min-[901px]:max-[1100px]:gap-x-[0.85rem] min-[901px]:max-[1100px]:gap-y-[0.45rem] min-[901px]:max-[1100px]:tracking-[0.07em]"
      >
        <HeaderNavButtons
          variant="footer"
          linkClassName="max-[900px]:min-h-[2.55rem] max-[900px]:flex-[1_1_6.6rem] max-[900px]:justify-center max-[900px]:px-[0.45rem] max-[900px]:py-[0.3rem]"
        />
      </nav>

      {/* Idioma e Assinatura */}
      <div className="flex min-w-0 max-w-full flex-wrap items-center justify-end gap-x-[0.6rem] gap-y-[0.45rem] justify-self-end leading-[1.35] max-[900px]:w-full max-[900px]:justify-center">
        <LanguageToggle showLabel={false} />
        <span className="h-[1.1em] w-px shrink-0 bg-olive-deep/[0.32]" aria-hidden="true" />
        <p className="m-0 min-w-0 leading-[1.35] tracking-[0.04em]">{t("footer.copy")}</p>
      </div>

      {/* Linha Legal */}
      <p className="col-span-full mx-0 mt-[0.15rem] flex max-w-[40rem] flex-wrap items-baseline justify-center gap-x-0 gap-y-1 justify-self-center text-center text-[0.62rem] leading-[1.55] tracking-[0.06em] text-muted opacity-70">
        <span>{t("legal.copy")}</span>
        <span className="mx-[0.35rem] opacity-60" aria-hidden="true">·</span>
        <Link href="/privacy" className="transition-opacity hover:text-olive-deep hover:opacity-100">
          {t("legal.privacy")}
        </Link>
        <span className="mx-[0.35rem] opacity-60" aria-hidden="true">·</span>
        <Link href="/terms" className="transition-opacity hover:text-olive-deep hover:opacity-100">
          {t("legal.terms")}
        </Link>
      </p>
    </footer>
  );
}
