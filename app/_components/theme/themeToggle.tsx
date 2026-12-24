"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/app/_lib/i18n";

const SVG_BASE =
  "col-start-1 row-start-1 size-[1.22rem] overflow-visible pointer-events-none origin-center [backface-visibility:hidden] will-change-[transform,opacity] duration-[0.4s] ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:transition-[opacity,transform] motion-reduce:transition-none";

export default function ThemeToggle() {
  const { t } = useI18n();
  const [theme, setTheme] = useState<"clara" | "kraft">("clara");

  useEffect(() => {
    const current =
      document.documentElement.getAttribute("data-theme") === "kraft"
        ? "kraft"
        : "clara";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(current);
  }, []);

  function flip() {
    const root = document.documentElement;
    const next = theme === "kraft" ? "clara" : "kraft";
    root.setAttribute("data-theme", next);
    setTheme(next);
    try {
      window.localStorage.setItem("haru-theme", next);
    } catch {
      /* ignore */
    }
  }

  return (
    <button
      type="button"
      className="group grid size-[2.35rem] place-items-center rounded-full text-olive-deep [-webkit-tap-highlight-color:transparent] touch-manipulation [transform:translateZ(0)] isolate opacity-100 pointer-fine:opacity-[0.88] pointer-fine:hover:opacity-100 pointer-fine:focus-visible:opacity-100 motion-safe:transition-opacity duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:[transform:scale(0.9)] motion-reduce:transition-none hover:cursor-pointer"
      onClick={flip}
      aria-pressed={theme === "kraft"}
      aria-label={theme === "kraft" ? t("theme.toClara") : t("theme.toKraft")}
    >
      <svg
        className={`${SVG_BASE} fill-current stroke-none opacity-100 [transform:rotate(0deg)_scale(1)] kraft:opacity-0 kraft:[transform:rotate(80deg)_scale(0.35)]`}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <circle
          className="fill-none stroke-current stroke-[0.7] opacity-0 [transform-box:view-box] origin-center motion-safe:pointer-fine:clara:group-hover:animate-moon-halo motion-safe:pointer-fine:clara:group-focus-visible:animate-moon-halo"
          cx="12"
          cy="12"
          r="8.4"
        />
        <path
          className="[transform-box:view-box] origin-center motion-safe:pointer-fine:clara:group-hover:animate-moon-sway motion-safe:pointer-fine:clara:group-focus-visible:animate-moon-sway"
          d="M16.5 12.5A6.5 6.5 0 0 1 11 5.1 7 7 0 1 0 18.9 13a6.5 6.5 0 0 1-2.4-.5Z"
        />
      </svg>
      <svg
        className={`${SVG_BASE} fill-none stroke-current stroke-[1.6] [stroke-linecap:round] [stroke-linejoin:round] opacity-0 [transform:rotate(-80deg)_scale(0.35)] kraft:opacity-100 kraft:[transform:rotate(0deg)_scale(1)]`}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <circle
          className="[transform-box:view-box] origin-center"
          cx="12"
          cy="12"
          r="4"
        />
        <g className="[transform-box:view-box] origin-center motion-safe:pointer-fine:kraft:group-hover:animate-sun-rays motion-safe:pointer-fine:kraft:group-focus-visible:animate-sun-rays">
          <path d="M12 3v1.6M12 19.4V21M4.9 4.9l1.1 1.1M18 18l1.1 1.1M3 12h1.6M19.4 12H21M4.9 19.1 6 18M18 6l1.1-1.1" />
        </g>
      </svg>
    </button>
  );
}
