"use client";

import { useState, useEffect, useRef, useCallback, type MouseEvent, type TouchEvent, type KeyboardEvent } from "react";
import ResponsiveImage, { IMAGE_WIDTHS } from "../../media/responsiveImage";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "@/app/_lib/i18n";

export interface ReelImage {
  src: string;
  altKey: string;
}

interface EssayReelProps {
  images: ReelImage[];
  dwellMs?: number;
  priority?: boolean;
}

export default function EssayReel({
  images,
  dwellMs = 2500,
  priority = false,
}: EssayReelProps) {
  const [current, setCurrent] = useState(0);
  const [isHeld, setIsHeld] = useState(false);
  const { t } = useI18n();

  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const count = images.length;

  const show = useCallback(
    (index: number) => {
      setCurrent(((index % count) + count) % count);
    },
    [count],
  );

  const step = useCallback(
    (dir: number) => {
      show(current + dir);
    },
    [current, show],
  );

  // Intervalo automático de 2,5 segundos
  useEffect(() => {
    if (isHeld || count < 2) return;
    const interval = setInterval(() => {
      step(1);
    }, dwellMs);
    return () => clearInterval(interval);
  }, [isHeld, count, dwellMs, step]);

  // Navegação por clique nos 36% das laterais
  const handleStageClick = (e: MouseEvent<HTMLDivElement>) => {
    // Se clicou diretamente nos botões ou dots, ignora
    if ((e.target as HTMLElement).closest("button")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x < rect.width * 0.36) {
      step(-1);
    } else if (x > rect.width * 0.64) {
      step(1);
    }
  };

  // Navegação por teclado
  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    }
  };

  // Suporte a swipe em touchscreens
  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    setIsHeld(true);
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    setIsHeld(false);
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
      step(dx < 0 ? 1 : -1);
    }
  };

  return (
    <figure
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsHeld(true)}
      onMouseLeave={() => setIsHeld(false)}
      onFocus={() => setIsHeld(true)}
      onBlur={() => setIsHeld(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      aria-label="Carrossel de fotografias da matéria"
      className="reveal group relative m-0 aspect-video w-full select-none overflow-hidden rounded-[0.95rem] bg-olive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-olive"
    >
      {/* Mídia com crossfade */}
      <div
        onClick={handleStageClick}
        className="relative h-full w-full cursor-pointer"
      >
        {images.map((img, i) => (
          <ResponsiveImage
            key={img.src}
            src={img.src}
            alt={t(img.altKey)}
            widths={IMAGE_WIDTHS.essay}
            sizes="(max-width: 768px) 100vw, 50vw"
            fill
            loading={priority && i === 0 ? "eager" : "lazy"}
            fetchPriority={priority && i === 0 ? "high" : "low"}
            preload={priority && i === 0}
            className={`object-cover transition-opacity duration-700 ease-in-out ${
              i === current
                ? "z-10 opacity-100"
                : "pointer-events-none z-0 opacity-0"
            }`}
          />
        ))}
      </div>

      {/* Navegação lateral */}
      <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-between px-[0.7rem] opacity-0 transition-opacity duration-300 group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            step(-1);
          }}
          aria-label={t("essay.reel.prev")}
          className="relative grid h-[2.6rem] w-[2.6rem] place-items-center rounded-full border border-olive/35 bg-ivory/85 text-olive-deep transition-colors hover:bg-ivory focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-olive-deep pointer-events-auto before:absolute before:-inset-[0.85rem] before:content-['']"
        >
          <ChevronLeft className="h-[1.05rem] w-[1.05rem]" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            step(1);
          }}
          aria-label={t("essay.reel.next")}
          className="relative grid h-[2.6rem] w-[2.6rem] place-items-center rounded-full border border-olive/35 bg-ivory/85 text-olive-deep transition-colors hover:bg-ivory focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-olive-deep pointer-events-auto before:absolute before:-inset-[0.85rem] before:content-['']"
        >
          <ChevronRight className="h-[1.05rem] w-[1.05rem]" aria-hidden="true" />
        </button>
      </div>

      {/* Indicadores de bolinhas */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[0.75rem] z-20 flex items-center justify-center gap-[0.42rem] opacity-0 transition-opacity duration-300 group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
        {images.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              show(i);
            }}
            aria-label={`Slide ${i + 1}`}
            aria-current={i === current ? "true" : undefined}
            className={`pointer-events-auto h-[0.46rem] rounded-full border-0 transition-all duration-300 ${
              i === current
                ? "w-[0.46rem] bg-ivory"
                : "w-[0.46rem] bg-ivory/50 hover:bg-ivory/80"
            } shadow-[0_0_0_1px_color-mix(in_srgb,var(--h-olive-deep)_28%,transparent)]`}
          />
        ))}
      </div>
    </figure>
  );
}
