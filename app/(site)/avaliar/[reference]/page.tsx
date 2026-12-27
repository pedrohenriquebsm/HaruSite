import type { Metadata } from "next";
import FeedbackForm from "@/app/_components/feedbackForm";
import { verifyEmailPurpose } from "@/app/_lib/emailLinks";
import { findFeedbackForOrder } from "@/app/_lib/feedback";
import { findOrderByReference } from "@/app/_lib/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "HARU — Avalie seu pedido",
  description: "Conte como foi sua experiência com a HARU.",
  robots: { index: false, follow: false },
};

function pick(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) || "";
}

export default async function FeedbackPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { reference } = await params;
  const sp = await searchParams;
  const token = pick(sp.t);
  const order = await findOrderByReference(reference).catch(() => undefined);
  const valid = Boolean(order && token && verifyEmailPurpose("feedback", order.id, token));
  const existing =
    valid && order
      ? await findFeedbackForOrder(order.id).catch(() => undefined)
      : undefined;
  return (
    <main className="w-full">
      <FeedbackForm
        reference={reference}
        token={token}
        valid={valid}
        initial={
          existing
            ? { rating: existing.rating, comment: existing.comment }
            : null
        }
      />
    </main>
  );
}
