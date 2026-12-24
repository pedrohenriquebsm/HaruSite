"use client";

import Product from "../product/product";
import { PRODUCTS } from "@/app/_data/products";
import { useI18n } from "@/app/_lib/i18n";
import { KICKER, PAGE_PAD } from "@/app/_lib/uiClasses";

export default function ProductsIndex() {
  const { t } = useI18n();

  return (
    <main id="conteudo" tabIndex={-1}>
      <section className={`${PAGE_PAD} bg-ivory pb-[5rem] pt-[4rem] transition-colors duration-[var(--theme-time)] ease-[var(--theme-ease)] max-[900px]:pb-[2.75rem] max-[900px]:pt-[1rem]`}>
        <div className="mb-[3.5rem] flex items-end justify-between gap-8 max-[900px]:flex-col max-[900px]:items-start">
          <div>
            <p className={`${KICKER} reveal`}>{t("shop.kicker")}</p>
            <h1 className="reveal m-0 font-display text-[clamp(2.2rem,4vw,3.4rem)] font-medium leading-[1.12] text-olive-deep">
              {t("shop.title")}
            </h1>
            <p className="reveal mt-3 font-light text-muted">{t("shop.lead")}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-[clamp(1.4rem,3vw,2.2rem)] min-[640px]:grid-cols-2 min-[980px]:grid-cols-3">
          {PRODUCTS.map((product) => (
            <Product key={product.slug} product={product} />
          ))}
        </div>
      </section>
    </main>
  );
}
