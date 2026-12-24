/** Tailwind utility strings shared across components. */
export const PAGE_PAD =
  "pl-[max(var(--page-pad),env(safe-area-inset-left,0px))] pr-[max(var(--page-pad),env(safe-area-inset-right,0px))]";

export const PAGE_COLUMN_44 =
  "max-w-[calc(44rem+var(--page-pad))] pl-[max(var(--page-pad),env(safe-area-inset-left,0px))] pr-[max(1.35rem,env(safe-area-inset-right,0px))]";

export const PAGE_COLUMN_42 =
  "max-w-[calc(42rem+var(--page-pad))] pl-[max(var(--page-pad),env(safe-area-inset-left,0px))] pr-[max(1.35rem,env(safe-area-inset-right,0px))]";

export const KICKER =
  "mb-[1.4rem] text-[0.7rem] uppercase tracking-[0.28em] text-olive";

const CTA_BASE =
  "inline-flex items-center justify-center gap-[0.7rem] border border-olive-deep text-[0.72rem] capitalize tracking-[0.2em] [background-image:linear-gradient(105deg,transparent_0%,transparent_38%,color-mix(in_srgb,var(--h-ivory)_24%,transparent)_50%,transparent_62%)] [background-size:240%_100%] [background-position:130%_0] [transition:background-color_0.5s_var(--ease),background-position_0.75s_var(--ease),color_0.5s_var(--ease),border-color_0.5s_var(--ease)]";

export const CTA_LINE = `${CTA_BASE} cursor-pointer bg-transparent px-[1.6rem] py-[0.95rem] text-olive-deep hover:bg-olive-deep hover:text-ivory hover:[background-position:-30%_0] focus-visible:bg-olive-deep focus-visible:text-ivory focus-visible:[background-position:-30%_0]`;

export const CTA_SOLID = `${CTA_BASE} cursor-pointer bg-olive-deep text-ivory hover:bg-forest hover:text-ivory hover:[background-position:-30%_0] focus-visible:bg-forest focus-visible:text-ivory focus-visible:[background-position:-30%_0] disabled:cursor-default`;
