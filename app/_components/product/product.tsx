"use client";

import { useState, useRef, type MouseEvent } from "react";
import Link from "next/link";
import { useI18n, money } from "@/app/_lib/i18n";
import type { ProductShape } from "@/app/_data/products";
import ResponsiveImage, { IMAGE_WIDTHS } from "../media/responsiveImage";

export default function Product({ product }: { product: ProductShape }) {
  const { t } = useI18n();
  const [activePhoto, setActivePhoto] = useState(0);
  const [galleryActive, setGalleryActive] = useState(false);
  const mediaRef = useRef<HTMLDivElement>(null);
  const photos = galleryActive ? product.gallery : product.gallery.slice(0, 1);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!mediaRef.current || product.gallery.length < 2) return;
    const rect = mediaRef.current.getBoundingClientRect();
    if (!rect.width) return;
    const x = Math.min(0.999, Math.max(0, (e.clientX - rect.left) / rect.width));
    const nextIndex = Math.min(
      product.gallery.length - 1,
      Math.floor(x * product.gallery.length),
    );
    if (nextIndex !== activePhoto) {
      setActivePhoto(nextIndex);
    }
  };

  const handleMouseLeave = () => {
    setActivePhoto(0);
    setGalleryActive(false);
  };

  return (
    <article className="reveal group flex w-full cursor-pointer flex-col">
      <Link
        href={`/products/${product.slug}`}
        className="relative block aspect-square w-full overflow-hidden bg-ivory"
      >
        <div
          ref={mediaRef}
          onMouseEnter={() => {
            if (product.gallery.length > 1) setGalleryActive(true);
          }}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="relative h-full w-full cursor-pointer select-none"
        >
          {photos.map((src, i) => (
            <ResponsiveImage
              key={src}
              src={src}
              alt={t(`${product.prefix}.alt`)}
              widths={IMAGE_WIDTHS.product}
              sizes="(max-width: 640px) calc(100vw - 48px), (max-width: 980px) 50vw, 33vw"
              fill
              loading="lazy"
              fetchPriority="low"
              className={`object-contain transition-opacity duration-150 ${
                i === activePhoto
                  ? "z-10 opacity-100"
                  : "pointer-events-none z-0 opacity-0"
              }`}
            />
          ))}
        </div>
      </Link>

      <div className="flex flex-col px-[0.1rem] pt-[1.35rem]">
        <h3 className="m-0 font-display text-[1.55rem] font-medium leading-tight text-olive-deep">
          <Link
            href={`/products/${product.slug}`}
            className="text-inherit transition-opacity hover:opacity-70"
          >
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
            className="border-b border-olive/40 pb-[0.12rem] text-[0.72rem] uppercase tracking-[0.18em] text-olive transition-colors hover:border-olive-deep hover:text-olive-deep group-hover:border-olive-deep group-hover:text-olive-deep"
          >
            {t("product.view")}
          </Link>
        </div>
      </div>
    </article>
  );
}
