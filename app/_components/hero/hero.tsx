"use client";

import { ArrowDown } from "lucide-react";
import {
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type Lenis from "lenis";
import { asset } from "@/app/_lib/assets";
import { useI18n } from "@/app/_lib/i18n";
import ResponsiveImage, { IMAGE_WIDTHS } from "../media/responsiveImage";
import { scrollPageTo } from "../smoothScroll/smoothScroll";

// No SSR o useLayoutEffect não roda; no cliente garante que o cleanup do
// ScrollTrigger aconteça ANTES de o React remover o DOM (evita removeChild
// e refs anulados).
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Transição do hero replicada do site antigo (index.html):
 * a seção fica presa (pin) enquanto a imagem A (bambu de baixo) cresce
 * (scale 1 → 2.05) e, a partir de 55% do progresso, a imagem B (troncos
 * próximos) aparece com fade + zoom (scale 1 → 1.16) enquanto a imagem A
 * some. A marca sobe junto (y → -24) e o arro de rolagem se apaga no final.
 *
 * IMPORTANTE: o pin é feito por `position: sticky` (track + seção), NÃO pelo
 * `pin: true` do ScrollTrigger. O pin do ScrollTrigger
 * envolve a <section> num div "pin-spacer", quebrando o DOM que o React
 * gerencia e causando os erros `Node.insertBefore`/`Node.removeChild`
 * (NotFoundError) em re-render, unmount e HMR. O ScrollTrigger aqui só conduz
 * a timeline (transform/opacity) durante o scroll — nenhuma mutação
 * estrutural, então o React nunca disputa o DOM.
 */
// Hero não recebe props: com memo() o React pula a re-renderização da seção
// pinada quando o layout re-renderiza (ex.: estado do carrinho), mantendo
// intactos os estilos inline (transform/opacity) aplicados pelo GSAP.
function Hero() {
  const { t } = useI18n();
  const trackRef = useRef<HTMLDivElement>(null);
  const imgARef = useRef<HTMLDivElement>(null);
  const imgBRef = useRef<HTMLDivElement>(null);
  const brandRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLButtonElement>(null);
  const [secondImageReady, setSecondImageReady] = useState(false);

  // A imagem B só aparece depois de rolar no desktop. Carregá-la no primeiro
  // scroll evita disputar banda com o LCP e não baixa nada no mobile/touch.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia(
      "(hover: hover) and (pointer: fine)",
    ).matches;
    if (reduce || !finePointer) return;

    let loaded = false;
    const load = () => {
      if (loaded) return;
      loaded = true;
      setSecondImageReady(true);
      removeListeners();
    };
    const onScroll = () => {
      if (window.scrollY > 1) load();
    };
    const removeListeners = () => {
      window.removeEventListener("scroll", onScroll);
    };

    if (window.scrollY > 1) {
      load();
      return;
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return removeListeners;
  }, []);

  useIsomorphicLayoutEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia(
      "(hover: hover) and (pointer: fine)",
    ).matches;
    // O CSS também desativa o pin (position: static) nesses casos, então o
    // hero rola normalmente — aqui apenas não carregamos o GSAP.
    if (reduce || !finePointer) return;

    // Captura os elementos uma única vez. Nas fases de cleanup o React pode
    // já ter anulado os refs, então nunca dependemos deles depois daqui.
    const track = trackRef.current;
    const imgA = imgARef.current;
    const imgB = imgBRef.current;
    const brand = brandRef.current;
    const hint = hintRef.current;
    if (!track || !imgA || !imgB || !brand || !hint) return;

    let cancelled = false;
    let cleanup: (() => void) | undefined;

    void (async () => {
      const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (cancelled) return;

      gsap.registerPlugin(ScrollTrigger);

      let lenis: Lenis | null = (window as unknown as { haruLenis?: Lenis })
        .haruLenis ?? null;
      const scrollTriggerUpdate = () => ScrollTrigger.update();
      const syncLenis = () => {
        if (lenis) lenis.on("scroll", scrollTriggerUpdate);
      };
      const unsyncLenis = () => {
        if (lenis) lenis.off("scroll", scrollTriggerUpdate);
      };
      syncLenis();
      const onLenisReady = (event: Event) => {
        lenis = (event as CustomEvent<Lenis>).detail;
        syncLenis();
      };
      window.addEventListener("haru:lenis-ready", onLenisReady);

      const mm = gsap.matchMedia();

      const buildHero = (scaleA: number, scaleB: number) => {
        // Sem `pin`: a seção fica presa via CSS `position: sticky`. O
        // ScrollTrigger apenas conduz a timeline durante o pin — nenhum
        // pin-spacer é criado, então o React nunca reconcilia DOM mutado.
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: track,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.6,
          },
        });

        tl.fromTo(
          imgA,
          { scale: 1, opacity: 1 },
          { scale: scaleA, opacity: 1, duration: 0.58, ease: "none" },
          0,
        )
          // Marca e arro permanecem até o final do pin: o fade só começa no
          // último trecho (0.6s de uma timeline de 0.85s) e termina junto
          // com o fim do crossfade das imagens.
          .to(brand, { opacity: 0, y: -24, duration: 0.25, ease: "none" }, 0.6)
          .to(hint, { opacity: 0, duration: 0.25, ease: "none" }, 0.6)
          .fromTo(
            imgB,
            { opacity: 0, scale: 1 },
            { opacity: 1, scale: scaleB, duration: 0.3, ease: "none" },
            0.55,
          )
          .to(imgA, { opacity: 0, duration: 0.3, ease: "none" }, 0.55);

        return () => {
          if (tl.scrollTrigger) tl.scrollTrigger.kill();
          tl.kill();
          gsap.set([imgA, imgB, brand, hint], { clearProps: "all" });
        };
      };

      mm.add("(min-width: 768px)", () => buildHero(2.05, 1.16));
      mm.add("(max-width: 767px)", () => buildHero(1, 1));

      // Sem pin-spacer o refresh é inofensivo: o rAF + load apenas garantem
      // medições corretas após a carga de fontes/imagens.
      let rafId = 0;
      const refresh = () => ScrollTrigger.refresh();
      rafId = requestAnimationFrame(refresh);
      window.addEventListener("load", refresh, { once: true });

      cleanup = () => {
        try {
          unsyncLenis();
          if (rafId) cancelAnimationFrame(rafId);
          window.removeEventListener("haru:lenis-ready", onLenisReady);
          // mm.revert() encerra timelines/ScrollTriggers; sem pin não há DOM
          // estrutural a restaurar.
          mm.revert();
          window.removeEventListener("load", refresh);
          ScrollTrigger.refresh();
        } catch {
          /* limpeza em estado parcial: nada a fazer */
        }
      };
    })();

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);

  const handleScrollDown = () => {
    scrollPageTo("#loja");
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key !== "Enter" && event.key !== "ArrowDown") return;
      const root = document.documentElement;
      if (root.classList.contains("cart-open") || root.classList.contains("nav-open")) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (event.key === "Enter" && target?.closest("button, a, summary")) return;
      const track = trackRef.current;
      if (!track || track.getBoundingClientRect().bottom <= 8) return;
      event.preventDefault();
      scrollPageTo("#loja", false, 0.55);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      ref={trackRef}
      className="hero-track relative h-[220vh] max-[767px]:h-[185lvh] pointer-coarse:h-screen! motion-reduce:h-screen!"
    >
      <section
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a, button, input")) return;
          handleScrollDown();
        }}
        className="sticky top-0 h-dvh min-h-svh w-full cursor-pointer overflow-hidden bg-ivory text-ivory [transition:background-color_var(--theme-time)_var(--theme-ease),color_var(--theme-time)_var(--theme-ease)] max-[767px]:h-[100lvh] max-[767px]:max-h-[100lvh] max-[767px]:min-h-[100lvh] pointer-coarse:static! motion-reduce:static!"
        id="top"
        aria-label={t("hero.aria")}
      >
        {/* Imagem A — base (bambu visto de baixo) */}
        <div
          ref={imgARef}
          className="absolute inset-0"
          style={{ transformOrigin: "50% 38%" } as CSSProperties}
        >
          <ResponsiveImage
            src={asset("/background/hero-bamboo.jpg")}
            alt={t("hero.imgA")}
            widths={IMAGE_WIDTHS.hero}
            sizes="100vw"
            width={2560}
            height={1440}
            loading="eager"
            fetchPriority="high"
            preload
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>

        {/* Imagem B — crossfade (troncos próximos) */}
        <div
          ref={imgBRef}
          className="absolute inset-0 opacity-0"
          style={{ transformOrigin: "50% 38%" } as CSSProperties}
        >
          {secondImageReady && (
            <ResponsiveImage
              src={asset("/background/hero-2.jpg")}
              alt={t("hero.imgB")}
              widths={IMAGE_WIDTHS.hero}
              sizes="100vw"
              width={2560}
              height={1707}
              loading="eager"
              fetchPriority="low"
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
        </div>

        <div
          className="pointer-events-none absolute inset-0 z-[1] [background:radial-gradient(ellipse_at_50%_44%,rgba(12,18,10,0.28)_0%,rgba(12,18,10,0.12)_42%,rgba(12,18,10,0.5)_100%)] motion-safe:animate-hero-fade"
          aria-hidden="true"
        />

        {/* Marca */}
        <div
          ref={brandRef}
          className="absolute inset-0 z-[2] flex select-none flex-col items-center justify-center px-5 pb-[4.5rem] pt-8 text-center"
        >
          <div
            className="motion-safe:animate-hero-rise"
            style={{ animationDelay: "150ms" }}
          >
            <ResponsiveImage
              src={asset("/logos/logo-light.png")}
              alt={t("hero.logo")}
              widths={IMAGE_WIDTHS.logoLight}
              sizes="(max-width: 700px) 127px, 168px"
              width={587}
              height={695}
              loading="eager"
              fetchPriority="low"
              className="h-auto w-[min(10.45rem,35.2vw)] drop-shadow-[0_8px_24px_rgba(0,0,0,0.25)] max-[700px]:w-[7.92rem]"
            />
          </div>
          <h1
            className="mt-[1.6rem] max-w-full text-center font-display text-[clamp(2.6rem,12vw,7.2rem)] font-medium leading-[0.95] tracking-[clamp(0.14em,3.2vw,0.34em)] indent-[clamp(0.14em,3.2vw,0.34em)] text-ivory motion-safe:animate-hero-rise"
            style={{ animationDelay: "300ms" }}
          >
            HARU
          </h1>
          <p
            className="mt-[1.15rem] max-w-[min(22rem,88%)] text-center text-[clamp(0.7616rem,1.624vw,0.896rem)] font-normal leading-[1.5] tracking-[0.12em] text-ivory opacity-100 [text-shadow:0_0_3px_rgba(12,18,10,1),0_2px_10px_rgba(12,18,10,1),0_8px_28px_rgba(12,18,10,1),0_18px_48px_rgba(12,18,10,1),0_28px_94px_rgba(12,18,10,1)] motion-safe:animate-hero-rise"
            style={{ animationDelay: "450ms" }}
          >
            {t("hero.tag")}
          </p>
        </div>

        {/* Arro de rolagem (Desça) */}
        <button
          ref={hintRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleScrollDown();
          }}
          className="absolute bottom-7 left-1/2 z-[3] flex -translate-x-1/2 cursor-pointer flex-col items-center gap-[0.62rem] px-[0.7rem] py-[0.4rem] text-[0.84rem] font-medium uppercase leading-none tracking-[0.3em] text-ivory opacity-90 [text-shadow:0_1px_10px_rgba(12,18,10,0.55)] transition-opacity hover:opacity-100 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-[6px] focus-visible:outline-current"
        >
          <span
            className="motion-safe:animate-hero-fade"
            style={{ animationDelay: "700ms" }}
          >
            {t("hero.hint")}
          </span>
          <ArrowDown className="size-[1.55rem] motion-safe:animate-dip" />
        </button>
      </section>
    </div>
  );
}

export default memo(Hero);
