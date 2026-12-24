"use client";

import { useState, type MouseEvent } from "react";
import Link from "next/link";
import { useI18n, money } from "@/app/_lib/i18n";
import type { ProductShape } from "@/app/_data/products";
import ResponsiveImage, { IMAGE_WIDTHS } from "../media/responsiveImage";

export default function Product({ product }: { product: ProductShape }) {
  const { t } = useI18n();
  const [frame, setFrame] = useState(0);

  function scrub(event: MouseEvent<HTMLAnchorElement>) {
    if (product.gallery.length < 2) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.min(0.999, Math.max(0, (event.clientX - rect.left) / rect.width));
    setFrame(
      Math.min(
        product.gallery.length - 1,
        Math.floor(ratio * product.gallery.length),
      ),
    );
  }

  return (
    <article className="reveal group flex w-full cursor-pointer flex-col">
      <Link
        href={`/products/${product.slug}`}
        className="relative block aspect-square w-full overflow-hidden bg-ivory [transition:background-color_var(--theme-time)_var(--theme-ease)]"
        data-scrub
        onMouseMove={scrub}
        onMouseLeave={() => setFrame(0)}
      >
        <span
          className="absolute inset-0 flex h-full w-full transition-transform duration-500 ease-[var(--ease)] motion-reduce:transition-none"
          style={{ transform: `translateX(-${frame * 100}%)` }}
        >
          {product.gallery.map((src, index) => (
            <span
              key={src}
              className="relative block h-full w-full shrink-0 grow-0 basis-full"
            >
              <ResponsiveImage
                src={src}
                alt={index === 0 ? t(`${product.prefix}.alt`) : ""}
                widths={IMAGE_WIDTHS.product}
                sizes="(max-width: 640px) calc(100vw - 48px), (max-width: 980px) 50vw, 33vw"
                fill
                loading="lazy"
                fetchPriority="low"
                className="object-contain"
              />
            </span>
          ))}
        </span>
      </Link>

      <div className="flex flex-col px-[0.1rem] pt-[1.35rem]">
        <h3 className="m-0 font-display text-[1.55rem] font-medium leading-tight text-olive-deep">
          <Link href={`/products/${product.slug}`} className="text-inherit">
            {t(`${product.prefix}.name`)}
          </Link>
        </h3>
        <p className="m-0 mt-[0.2rem] min-h-[2.5rem] text-[0.82rem] leading-relaxed tracking-[0.04em] text-muted">
          {t(`${product.prefix}.meta`)}
        </p>
        <div className="mt-4 flex items-baseline justify-between gap-4">
          <span className="text-[0.92rem] tracking-[0.04em] text-text">
            {product.available ? money(product.price) : t("product.unavailable")}
          </span>
          <Link
            href={`/products/${product.slug}`}
            aria-label={`${t("product.view")} — ${t(`${product.prefix}.name`)}`}
            className="border-b border-olive/40 pb-[0.12rem] text-[0.72rem] uppercase tracking-[0.18em] text-olive hover:border-olive-deep hover:text-olive-deep focus-visible:border-olive-deep focus-visible:text-olive-deep group-hover:border-olive-deep group-hover:text-olive-deep"
          >
            {t("product.view")}
          </Link>
        </div>
      </div>
    </article>
  );
}
