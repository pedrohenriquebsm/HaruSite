import { requireAdmin } from "@/app/_lib/requireAdmin";
import { getFreeShippingThreshold, listCoupons, listRedemptions } from "@/app/_lib/coupons";
import CouponsManager from "../../_components/couponsManager";

export const dynamic = "force-dynamic";

export default async function CouponsPage() {
  await requireAdmin();
  const [coupons, redemptions, thresholdCents] = await Promise.all([
    listCoupons(),
    listRedemptions(100),
    getFreeShippingThreshold(),
  ]);
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="font-[Cormorant_Garamond_Variable] text-3xl font-medium text-olive-deep sm:text-5xl">
          Cupons e promoções
        </h1>
        <p className="text-sm text-muted">
          Cupons percentuais, de valor fixo ou frete grátis, com validade, limites e regra de primeiro pedido.
        </p>
      </div>
      <CouponsManager
        coupons={coupons}
        redemptions={redemptions}
        thresholdCents={thresholdCents}
      />
    </>
  );
}
