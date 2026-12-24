"use client";

import Product from "../product/product";
import { PRODUCTS } from "@/app/_data/products";
import { useI18n } from "@/app/_lib/i18n";
import { KICKER, PAGE_PAD } from "@/app/_lib/uiClasses";

export default function ProductsGallery() {
  const { t } = useI18n();

  return (
    <section
      className={`${PAGE_PAD} scroll-mt-[calc(var(--nav-h)+0.4rem)] relative bg-ivory pb-[5rem] pt-[8.5rem] transition-colors duration-[var(--theme-time)] ease-[var(--theme-ease)] max-[900px]:pb-[2.75rem] max-[900px]:pt-[5.5rem]`}
      id="loja"
    >
      {/* Âncora alternativa para compatibilidade com rotas em inglês / links antigos */}
      <div id="store" className="-translate-y-24" />

      <div className="mb-[3.5rem] flex items-end justify-between gap-8 max-[900px]:flex-col max-[900px]:items-start">
        <div>
          <p className={`${KICKER} reveal`}>{t("shop.kicker")}</p>
          <h2 className="reveal m-0 font-display text-[clamp(2.2rem,4vw,3.4rem)] font-medium leading-[1.12] text-olive-deep">
            {t("shop.title")}
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-[clamp(1.4rem,3vw,2.2rem)] min-[640px]:grid-cols-2 min-[980px]:grid-cols-3">
        {PRODUCTS.map((product) => (
          <Product key={product.slug} product={product} />
        ))}
      </div>
    </section>
  );
}
