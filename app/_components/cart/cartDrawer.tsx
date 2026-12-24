"use client";

import dynamic from "next/dynamic";
import { useEffect, useId } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowLeft, Minus, Plus, X } from "lucide-react";
import { useCart } from "./cartContext";
import { asset } from "@/app/_lib/assets";
import { useI18n, money } from "@/app/_lib/i18n";
import { CTA_SOLID } from "@/app/_lib/uiClasses";
import { getProduct } from "@/app/_data/products";
import ResponsiveImage, { IMAGE_WIDTHS } from "../media/responsiveImage";

const CheckoutPanel = dynamic(() => import("../checkout/checkoutPanel"), {
  loading: () => <div className="py-12 text-center text-sm text-muted">…</div>,
});

const BASKET_DROP_ANIMATION =
  "opacity-0 [transform-box:fill-box] origin-center motion-safe:pointer-fine:group-hover:animate-cart-drop motion-safe:pointer-fine:group-focus-visible:animate-cart-drop";

function BasketIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="pointer-events-none size-[1.22rem] overflow-visible fill-none stroke-current stroke-[1.55] [stroke-linecap:round] [stroke-linejoin:round]"
    >
      <g className="fill-current stroke-none">
        <circle className={BASKET_DROP_ANIMATION} cx="9.7" cy="5.05" r="0.55" />
        <circle
          className={BASKET_DROP_ANIMATION}
          cx="12.15"
          cy="4.15"
          r="0.46"
          style={{ animationDelay: "0.16s" }}
        />
        <circle
          className={BASKET_DROP_ANIMATION}
          cx="14.35"
          cy="5.35"
          r="0.4"
          style={{ animationDelay: "0.32s" }}
        />
      </g>
      <path
        d="M8.85 8.2V6.2A3.15 3.15 0 0 1 12 3.1 3.15 3.15 0 0 1 15.15 6.2V8.2"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <ellipse cx="12" cy="8.35" rx="7.35" ry="1.9" strokeWidth="1.2" />
      <path
        d="M4.9 8.55c.55 3.55 1.15 9.35 7.1 9.35s6.55-5.8 7.1-9.35"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M6.7 11.85c.5 2.7 1.7 4.85 5.3 4.85s4.8-2.15 5.3-4.85"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M8.15 14.95c.4 1.25 1.3 2.05 3.85 2.05s3.45-.8 3.85-2.05"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function CartDrawer({ id: customId }: { id?: string }) {
  const generatedId = useId();
  const drawerId = customId || `cart-drawer-${generatedId.replace(/:/g, "")}`;
  const {
    items,
    count,
    total,
    isOpen,
    setIsOpen,
    view,
    setView,
    decrease,
    increase,
    remove,
    clear,
  } = useCart();
  const { t } = useI18n();

  const label = (slug: string) => {
    const product = getProduct(slug);
    return product ? t(`${product.prefix}.name`) : slug;
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, setIsOpen]);

  const overlay =
    typeof document !== "undefined" && isOpen
      ? createPortal(
          <>
            <div
              className="fixed inset-0 z-[70] bg-[rgba(26,36,24,0.38)] motion-safe:animate-cart-overlay-in"
              aria-hidden="true"
              onClick={() => setIsOpen(false)}
            />
            <aside
              id={drawerId}
              className="fixed inset-y-0 right-0 z-[71] flex w-full max-w-[26.5rem] flex-col overflow-hidden bg-ivory pt-[1.2rem] pb-[2rem] pl-[max(1.35rem,env(safe-area-inset-left,0px))] pr-[max(1.35rem,env(safe-area-inset-right,0px))] text-text shadow-2xl motion-safe:animate-cart-drawer-in"
              role="dialog"
              aria-modal="true"
              aria-label={view === "cart" ? t("cart.title") : t("cart.checkout")}
              data-lenis-prevent
            >
              <div
                className={`pointer-events-none absolute inset-0 z-0 bg-cover bg-center [transition:opacity_0.45s_var(--theme-ease),filter_var(--theme-time)_var(--theme-ease)] ${
                  items.length > 0
                    ? "opacity-[0.035] kraft:opacity-[0.025]"
                    : "opacity-[0.13] kraft:opacity-[0.1]"
                } kraft:[filter:sepia(0.42)_saturate(0.72)_brightness(0.96)]`}
                style={{
                  backgroundImage: `url("${asset("/background/cesta-fundo.jpg")}")`,
                }}
                aria-hidden="true"
              />

              {/* Cabeçalho da cesta */}
              <div className="relative z-[1] mb-[1.2rem] flex items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-2">
                  {view === "check" && (
                    <button
                      type="button"
                      onClick={() => setView("cart")}
                      className="flex h-9 w-9 shrink-0 items-center justify-center text-olive-deep transition-opacity hover:opacity-70 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-olive-deep"
                      aria-label={t("check.back")}
                    >
                      <ArrowLeft size={18} aria-hidden="true" />
                    </button>
                  )}
                  <h2 className="m-0 font-display text-[1.85rem] font-medium leading-[1.15] text-olive-deep">
                    {view === "cart" ? t("cart.title") : t("cart.checkout")}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center text-olive-deep transition-opacity hover:opacity-70 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-olive-deep"
                  aria-label={t("cart.close")}
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              <div className="relative z-[1] flex min-h-0 flex-1 flex-col">
                {view === "check" ? (
                  <div
                    className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-[1.25rem] pr-1 [overscroll-behavior:contain]"
                    data-lenis-prevent
                  >
                    <CheckoutPanel
                      items={items}
                      onBack={() => setView("cart")}
                      onPaid={() => clear()}
                    />
                  </div>
                ) : items.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-6 py-12 text-center text-muted">
                    <BasketIcon />
                    <p className="m-0 font-display text-[1.85rem] font-medium leading-[1.15] text-olive-deep">
                      {t("cart.empty")}
                    </p>
                    <Link
                      href="/#loja"
                      onClick={() => setIsOpen(false)}
                      className="inline-flex min-h-[2.55rem] items-center justify-center border border-olive-deep px-[1.35rem] text-[0.72rem] uppercase tracking-[0.2em] text-olive-deep transition-colors hover:bg-olive-deep hover:text-ivory focus-visible:bg-olive-deep focus-visible:text-ivory focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-olive-deep"
                    >
                      {t("cart.shop")}
                    </Link>
                  </div>
                ) : (
                  <ul
                    className="m-0 flex min-h-0 flex-1 list-none flex-col overflow-y-auto overflow-x-hidden pb-2 pt-[0.4rem] [overscroll-behavior:contain]"
                    data-lenis-prevent
                  >
                    {items.map((line) => (
                      <li
                        key={line.slug}
                        className="grid w-full min-w-0 grid-cols-[4.4rem_minmax(0,1fr)_auto] items-start gap-[0.75rem] border-b border-olive-deep/[0.14] py-[0.85rem]"
                      >
                        <ResponsiveImage
                          src={line.image}
                          alt={label(line.slug)}
                          widths={IMAGE_WIDTHS.product}
                          sizes="70px"
                          width={70}
                          height={70}
                          className="block h-[4.4rem] w-[4.4rem] bg-cream object-cover"
                        />
                        <div className="min-w-0">
                          <p className="m-0 font-display text-[1.15rem] font-medium leading-tight text-olive-deep">
                            {label(line.slug)}
                          </p>
                          <p className="m-0 mt-[0.15rem] text-[0.88rem]">
                            {money(line.price * line.qty)}
                          </p>
                          <div className="mt-[0.45rem] flex items-center gap-[0.45rem] text-[0.9rem]">
                            <button
                              type="button"
                              onClick={() => decrease(line.slug)}
                              className="flex h-[1.7rem] w-[1.7rem] items-center justify-center border border-olive-deep text-olive-deep transition-colors hover:bg-olive-deep hover:text-ivory focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-olive-deep"
                              aria-label={`− ${label(line.slug)}`}
                            >
                              <Minus size={12} aria-hidden="true" />
                            </button>
                            <span>{line.qty}</span>
                            <button
                              type="button"
                              onClick={() => increase(line.slug)}
                              className="flex h-[1.7rem] w-[1.7rem] items-center justify-center border border-olive-deep text-olive-deep transition-colors hover:bg-olive-deep hover:text-ivory focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-olive-deep"
                              aria-label={`+ ${label(line.slug)}`}
                            >
                              <Plus size={12} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => remove(line.slug)}
                          className="self-start p-1 text-olive transition-opacity hover:opacity-60 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-olive-deep"
                          aria-label={`${t("cart.remove")} — ${label(line.slug)}`}
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {view === "cart" && items.length > 0 && (
                <div className="relative z-[1] mt-4 border-t border-olive-deep/[0.14] pt-4">
                  <div className="mb-[0.9rem] flex justify-between text-olive-deep">
                    <span className="font-light">{t("cart.subtotal")}</span>
                    <span className="font-medium">{money(total)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView("check")}
                    className={`${CTA_SOLID} h-[2.55rem] min-h-[2.55rem] w-full px-[1.05rem] text-[0.72rem] tracking-[0.2em] text-ivory uppercase`}
                  >
                    {t("cart.checkout")}
                  </button>
                  <p className="m-0 mt-3 text-center text-[11px] font-light text-muted">
                    {t("check.lead")}
                  </p>
                </div>
              )}
            </aside>
          </>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setView("cart");
          setIsOpen(true);
        }}
        className="hover:cursor-pointer group relative grid size-[2.35rem] place-items-center text-olive-deep [-webkit-tap-highlight-color:transparent] touch-manipulation"
        aria-label={
          count > 0 ? `${t("cart.open")} (${count})` : t("cart.open")
        }
        aria-expanded={isOpen}
        aria-controls={drawerId}
      >
        <BasketIcon />
        {count > 0 && (
          <span className="absolute right-[0.08rem] top-[0.15rem] h-[1.05rem] min-w-[1.05rem] rounded-full bg-olive-deep px-[0.22rem] text-center text-[0.62rem] leading-[1.05rem] text-ivory">
            {count}
          </span>
        )}
      </button>
      {overlay}
    </>
  );
}
