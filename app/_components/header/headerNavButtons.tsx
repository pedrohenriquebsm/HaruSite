"use client";

import Link from "next/link";
import { useI18n } from "@/app/_lib/i18n";
import { useCart } from "../cart/cartContext";

const HEADER_LINK =
  "relative inline-flex items-center whitespace-nowrap px-[0.1rem] py-[0.45rem] opacity-[0.86] transition-opacity duration-[250ms] hover:opacity-100 focus-visible:opacity-100 after:absolute after:-bottom-[0.35rem] after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-[400ms] after:ease-[var(--ease)] after:content-[''] hover:after:scale-x-100 focus-visible:after:scale-x-100 max-[900px]:min-h-[2.6rem] max-[900px]:px-0 max-[900px]:py-[0.45rem] max-[900px]:after:hidden";

const FOOTER_LINK =
  "inline-flex flex-none items-center whitespace-nowrap transition-colors hover:text-olive-deep focus-visible:text-olive-deep";

const PUBLIC_LINKS = [
  ["/#loja", "nav.shop"],
  ["/#marca", "nav.brand"],
  ["/microplastic", "nav.matter"],
  ["/use-notes", "nav.use"],
  ["/#contato", "nav.contact"],
] as const;

const ACCOUNT_LINK = ["/conta", "nav.account"] as const;

export default function HeaderNavButtons({
  onItemClick,
  linkClassName = "",
  variant = "header",
}: {
  onItemClick?: () => void;
  linkClassName?: string;
  variant?: "header" | "footer";
}) {
  const { t } = useI18n();
  const { account } = useCart();
  const linkClass = variant === "footer" ? FOOTER_LINK : HEADER_LINK;
  const links = account ? [...PUBLIC_LINKS, ACCOUNT_LINK] : PUBLIC_LINKS;

  return (
    <>
      {links.map(([href, key]) => {
        const link = (
          <Link
            key={variant === "footer" ? key : undefined}
            href={href}
            onClick={onItemClick}
            className={`${linkClass} ${linkClassName}`}
          >
            {t(key)}
          </Link>
        );
        return variant === "footer" ? link : <li key={key}>{link}</li>;
      })}
    </>
  );
}
