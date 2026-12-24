"use client";

import { useEffect, useState, useRef, type MouseEvent, type TouchEvent } from "react";
import Link from "next/link";
import { ChevronLeft, QrCode, CreditCard, ShieldCheck } from "lucide-react";
import { asset } from "@/app/_lib/assets";
import { useCart } from "../cart/cartContext";
import { useI18n, money } from "@/app/_lib/i18n";
import { CTA_SOLID, PAGE_PAD } from "@/app/_lib/uiClasses";
import { track } from "@/app/_lib/trackClient";
import Shipping from "../shipping/shipping";
import { SPECS, type ProductShape } from "@/app/_data/products";
import ResponsiveImage, { IMAGE_WIDTHS } from "../media/responsiveImage";

export default function ProductPage({
  product,
  collection,
}: {
  product: ProductShape;
  collection: ProductShape[];
}) {
  const [active, setActive] = useState(0);
  const [isFading, setIsFading] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState("50% 50%");

  const frameRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const { add, openCart, openCheckout } = useCart();
  const { t } = useI18n();

  const specs = SPECS[product.slug] ?? [];
  const others = collection.filter((p) => p.slug !== product.slug && p.slug !== "suporte");

  useEffect(() => {
    track({ kind: "product_view", productId: product.id, path: `/products/${product.slug}` });
  }, [product.id, product.slug]);

  const handleThumbClick = (index: number) => {
    if (index === active) return;
    setIsFading(true);
    setTimeout(() => {
      setActive(index);
      setIsFading(false);
    }, 180);
  };

  // Zoom no desktop seguindo o cursor
  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
    setIsZoomed(true);
  };

  const handleMouseLeave = () => {
    setIsZoomed(false);
    setZoomOrigin("50% 50%");
  };

  // Suporte a swipe no mobile
  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        // swipe esquerda -> próxima foto
        handleThumbClick((active + 1) % product.gallery.length);
      } else {
        // swipe direita -> foto anterior
        handleThumbClick(
          (active - 1 + product.gallery.length) % product.gallery.length,
        );
      }
    }
  };

  const photoScale = isFading ? (isZoomed ? 1.16 : 1.035) : isZoomed ? 1.14 : 1;

  return (
    <main id="conteudo" tabIndex={-1} className="w-full">
      <article className={`${PAGE_PAD} grid gap-[2.2rem] pb-[3.4rem] pt-[3rem] min-[900px]:grid-cols-[1.08fr_0.92fr] min-[900px]:items-start min-[900px]:gap-x-[3.2rem] min-[900px]:pt-[2.2rem] max-[900px]:pt-[2.4rem]`}>
        {/* Galeria de Fotos */}
        <div className="relative min-w-0">
          <div className="flex flex-col gap-[0.7rem]">
            <figure
              ref={frameRef}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative m-0 aspect-square cursor-zoom-in touch-pan-y overflow-hidden rounded-[0.95rem] bg-ivory select-none"
            >
              <ResponsiveImage
                src={product.gallery[active]}
                alt={t(`${product.prefix}.alt`)}
                widths={IMAGE_WIDTHS.product}
                sizes="(max-width: 900px) 100vw, 50vw"
                fill
                loading="eager"
                fetchPriority="high"
                preload={active === 0}
                style={{
                  transformOrigin: zoomOrigin,
                  transform: `scale(${photoScale})`,
                }}
                className={`object-contain [transition:opacity_0.42s_cubic-bezier(0.4,0,0.2,1),transform_0.7s_cubic-bezier(0.4,0,0.2,1)] ${
                  isFading ? "opacity-0" : "opacity-100"
                }`}
              />
            </figure>

            {/* Miniaturas */}
            {product.gallery.length > 1 && (
              <div className="grid grid-cols-[repeat(4,minmax(0,1fr))] gap-[0.55rem] max-[900px]:gap-[0.4rem]">
                {product.gallery.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => handleThumbClick(i)}
                    aria-label={`Foto ${i + 1}`}
                    aria-current={i === active ? "true" : undefined}
                    className={`relative block aspect-square overflow-hidden rounded-[0.7rem] bg-ivory p-0 transition-opacity duration-300 hover:opacity-100 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-[3px] focus-visible:outline-olive-deep ${
                      i === active
                        ? "opacity-100 outline outline-1 outline-offset-[3px] outline-olive/70"
                        : "opacity-[0.58]"
                    }`}
                  >
                    <ResponsiveImage
                      src={src}
                      alt=""
                      widths={IMAGE_WIDTHS.product}
                      sizes="120px"
                      fill
                      className="object-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Informações do Produto */}
        <section className="flex flex-col text-olive-deep">
          <Link
            href="/#loja"
            className="mb-[0.65rem] inline-flex w-fit items-center gap-[0.45rem] text-[0.72rem] uppercase tracking-[0.18em] text-olive transition-colors hover:text-olive-deep focus-visible:text-olive-deep"
          >
            <ChevronLeft size={14} aria-hidden="true" />
            {t("product.back")}
          </Link>

          <div>
            <p className="m-0 mb-[0.28rem] text-[0.7rem] uppercase tracking-[0.28em] text-olive">
              {t("product.kicker")}
            </p>
            <h1 className="m-0 font-display text-[clamp(1.9rem,4vw,2.7rem)] font-medium leading-[1.08] tracking-[-0.015em] text-olive-deep">
              {t(`${product.prefix}.name`)}
            </h1>
            <p className="m-0 mt-[0.28rem] text-base tracking-[0.04em] text-olive-deep">
              {money(product.price)}
            </p>
          </div>

          <p className="m-0 mt-[0.7rem] text-[0.95rem] font-light leading-[1.45] text-text">
            {t(`${product.prefix}.desc`)}
          </p>

          {/* Botões de Ação */}
          <div className="mt-[0.9rem] grid grid-cols-2 items-stretch gap-[0.55rem] max-[720px]:grid-cols-1">
            {product.available ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    add(product);
                    openCart();
                  }}
                  className="inline-flex h-[2.55rem] min-h-[2.55rem] w-full items-center justify-center border border-olive-deep px-[1.05rem] text-[0.72rem] uppercase tracking-[0.2em] text-olive-deep transition-colors hover:bg-olive-deep hover:text-ivory focus-visible:bg-olive-deep focus-visible:text-ivory focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-olive-deep"
                >
                  {t("cart.add")}
                </button>
                <button
                  type="button"
                  onClick={() => openCheckout(product)}
                  className={`${CTA_SOLID} h-[2.55rem] min-h-[2.55rem] w-full px-[1.05rem] text-[0.72rem] uppercase tracking-[0.2em] text-ivory`}
                >
                  {t("product.order")}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled
                className="col-span-2 h-[2.55rem] min-h-[2.55rem] w-full cursor-not-allowed border border-olive-deep px-[1.05rem] text-[0.72rem] uppercase tracking-[0.2em] text-olive-deep opacity-60 max-[720px]:col-span-1"
              >
                {t("product.unavailable")}
              </button>
            )}
          </div>

          {/* Linha de Confiança */}
          <p className="mt-[0.75rem] flex items-start gap-[0.5rem] border-y border-olive-deep/[0.14] py-[0.55rem] text-[0.88rem] font-light leading-[1.4] text-muted">
            <ShieldCheck
              className="mt-[0.15rem] h-[1.05rem] w-[1.05rem] shrink-0 text-olive"
              aria-hidden="true"
            />
            <span>{t("trust.line")}</span>
          </p>

          {/* Tabela de Especificações */}
          <dl className="mt-[0.7rem] grid grid-cols-2 gap-x-[1.35rem] gap-y-[0.65rem] max-[720px]:grid-cols-1">
            {specs.map((spec) => (
              <div
                key={spec.label}
                className="flex min-w-0 flex-col gap-[0.2rem] border-b border-olive-deep/[0.12] pb-[0.45rem] last:col-span-full max-[720px]:last:col-span-1"
              >
                <dt className="m-0 text-[0.72rem] uppercase tracking-[0.16em] text-olive">
                  {t(spec.label)}
                </dt>
                <dd className="m-0 text-sm font-light text-text">
                  {t(spec.value)}
                </dd>
              </div>
            ))}
          </dl>

          {/* Calculadora de Frete */}
          {product.available && (
            <div className="mt-[0.85rem]">
              <Shipping slug={product.slug} />
            </div>
          )}

          {/* Métodos de Pagamento */}
          <section className="mt-[0.7rem] flex flex-col border-t border-olive-deep/[0.14] pt-[0.65rem]">
            <h2 className="m-0 text-[0.72rem] font-normal uppercase tracking-[0.16em] text-olive">
              {t("product.pay")}
            </h2>
            <p className="m-0 mt-[0.25rem] text-[0.88rem] font-light leading-[1.4] text-muted">
              {t("product.payLead")}
            </p>
            <ul
              className="m-0 mt-[0.5rem] flex list-none flex-wrap items-center gap-x-[0.9rem] gap-y-[0.45rem] p-0"
              aria-label={t("product.pay")}
            >
              <li className="inline-flex items-center gap-[0.4rem] text-[0.7rem] uppercase tracking-[0.1em] text-olive-deep">
                <QrCode
                  className="h-[1.15rem] w-[1.15rem] shrink-0 text-olive-deep"
                  aria-hidden="true"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="block h-[1.15rem] w-auto shrink-0 object-contain"
                  src={asset("/background/pix-word.png")}
                  alt="Pix"
                  width={214}
                  height={122}
                />
              </li>
              <li className="inline-flex items-center gap-[0.4rem] text-[0.7rem] uppercase tracking-[0.1em] text-olive-deep">
                <CreditCard
                  className="h-[1.05rem] w-[1.05rem] shrink-0 text-olive"
                  aria-hidden="true"
                />
                <span>{t("product.cardPay")}</span>
              </li>
              <li className="inline-flex items-center gap-[0.4rem] text-[0.7rem] uppercase tracking-[0.1em] text-olive-deep">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="block h-[1.45rem] w-auto shrink-0 object-contain"
                  src={asset("/background/apple-pay.png")}
                  alt=""
                  width={74}
                  height={44}
                />
                <span>{t("product.applePay")}</span>
              </li>
            </ul>
          </section>
        </section>
      </article>

      {/* Seção "Na coleção" */}
      {others.length > 0 && (
        <section
          className={`${PAGE_PAD} mx-auto w-full pb-[5.5rem] pt-[1.2rem]`}
          aria-labelledby="alsoTitle"
        >
          <h2
            id="alsoTitle"
            className="m-0 mb-[1.35rem] font-display text-[clamp(1.85rem,3vw,2.35rem)] font-medium leading-[1.1] tracking-[-0.01em] text-olive-deep"
          >
            {t("product.also")}
          </h2>

          <div className="grid grid-cols-1 gap-x-[2.4rem] gap-y-[1.35rem] min-[900px]:grid-cols-2">
            {others.map((item) => (
              <Link
                key={item.slug}
                href={`/products/${item.slug}`}
                className="group flex min-w-0 items-center gap-[1.15rem] text-olive-deep"
              >
                <span className="relative block h-[7.35rem] w-[7.35rem] shrink-0 overflow-hidden rounded-[0.9rem] bg-ivory max-[900px]:h-[6.4rem] max-[900px]:w-[6.4rem]">
                  <ResponsiveImage
                    src={item.gallery[0]}
                    alt={t(`${item.prefix}.alt`)}
                    widths={IMAGE_WIDTHS.product}
                    sizes="118px"
                    fill
                    loading="lazy"
                    className="object-contain transition-transform duration-700 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:scale-[1.06] group-focus-visible:scale-[1.06]"
                  />
                </span>
                <span className="flex min-w-0 flex-col items-start">
                  <span className="font-display text-[1.85rem] font-medium leading-[1.1] text-olive-deep">
                    {t(`${item.prefix}.name`)}
                  </span>
                  <span className="mt-[0.28rem] text-[0.95rem] tracking-[0.03em] text-muted">
                    {item.available
                      ? money(item.price)
                      : t("product.unavailable")}
                  </span>
                  <span className="mt-[0.42rem] text-[0.82rem] font-light underline underline-offset-[0.28rem] text-olive transition-colors group-hover:text-olive-deep group-focus-visible:text-olive-deep">
                    {t("product.view")}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
