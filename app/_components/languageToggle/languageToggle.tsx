"use client";

import { useI18n } from "@/app/_lib/i18n";

export default function LanguageToggle({ showLabel = true }: { showLabel?: boolean }) {
  const { lang, t, toggleLang } = useI18n();
  const nextLabel = lang === "pt" ? "EN" : "PT";
  const ariaLabel = lang === "pt" ? t("lang.toEn") : t("lang.toPt");

  return (
    <button
      type="button"
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded text-olive-deep transition-transform duration-[250ms] ease-[var(--ease)] hover:scale-[1.08] focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-olive-deep ${
        showLabel ? "min-h-8 p-1" : "size-8 p-0"
      }`}
      onClick={toggleLang}
      aria-label={showLabel ? `${ariaLabel} (${nextLabel})` : ariaLabel}
    >
      {/* Selo Hanko autêntico HARU */}
      <svg
        className="block size-[1.9rem] overflow-visible object-contain kraft:[filter:sepia(0.42)_saturate(0.78)_brightness(0.96)] [transition:filter_var(--theme-time)_var(--theme-ease)] motion-reduce:transition-none"
        viewBox="0 0 64 64"
        aria-hidden="true"
      >
        <rect x="25.4" y="15.2" width="28.6" height="35.2" rx="5.2" fill="var(--h-ivory)" />
        <text
          x="37.4"
          y="45.6"
          fill="var(--h-olive-deep)"
          fontFamily="'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', sans-serif"
          fontSize="18.5"
          fontWeight="500"
        >
          ほ
        </text>
        <path
          fill="var(--h-olive)"
          d="M16.5 8.9h20.4c3.5 0 6.3 2.8 6.3 6.3L28.1 52.2H16.5c-3.5 0-6.3-2.8-6.3-6.3V15.2c0-3.5 2.8-6.3 6.3-6.3z"
        />
        <path fill="var(--h-forest)" d="M32.1 43.2 28.1 52.2 38.6 56.4 41.4 47.1z" />
        <path fill="var(--h-ivory)" d="M16.9 21.5h4.1v7.5h7.3v-7.5h4.1V41.2h-4.1v-8.1h-7.3v8.1h-4.1z" />
      </svg>
      {showLabel && <span className="text-xs font-light uppercase tracking-widest">{nextLabel}</span>}
    </button>
  );
}
