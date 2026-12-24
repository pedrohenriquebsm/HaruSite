"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import HeaderNavButtons from "./headerNavButtons";
import ThemeToggle from "../theme/themeToggle";
import LanguageToggle from "../languageToggle/languageToggle";
import CartDrawer from "../cart/cartDrawer";
import { PAGE_PAD } from "@/app/_lib/uiClasses";

export default function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("nav-open", mobileMenuOpen);
    return () => root.classList.remove("nav-open");
  }, [mobileMenuOpen]);

  return (
    <header
      className={`${PAGE_PAD} sticky top-0 z-40 flex h-[var(--nav-h)] items-center justify-between gap-2 bg-ivory/[0.66] text-olive-deep backdrop-blur-md transition-colors duration-[var(--theme-time)] ease-[var(--theme-ease)]`}
      id="header"
    >
      <Link
        href="/#top"
        className="font-display text-[1.35rem] font-semibold tracking-[0.28em] indent-[0.28em] text-olive-deep"
      >
        HARU
      </Link>

      <div className="flex min-w-0 items-center gap-[1.35rem] max-[900px]:gap-0">
        <ul className="hidden list-none items-center gap-8 text-[0.78rem] font-normal uppercase tracking-[0.16em] min-[901px]:flex">
          <HeaderNavButtons />
        </ul>

        <div className="flex flex-row flex-nowrap items-center gap-[0.15rem] border-l border-olive-deep/[0.14] pl-[0.85rem] max-[900px]:gap-0 max-[900px]:border-l-0 max-[900px]:pl-0">
          <ThemeToggle />
          <LanguageToggle showLabel={false} />
          <CartDrawer id="cart-drawer-desktop" />
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="hidden h-[2.6rem] w-[2.6rem] flex-col items-center justify-center gap-[0.38rem] text-olive-deep max-[900px]:flex"
          aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Menu Dropdown Mobile */}
      {mobileMenuOpen && (
        <div className={`${PAGE_PAD} absolute left-0 right-0 top-full border-b border-olive-deep/[0.12] bg-ivory py-[1.1rem] shadow-lg min-[901px]:hidden`}>
          <ul className="flex flex-col items-start gap-[0.35rem] text-[0.78rem] font-normal uppercase tracking-[0.14em] text-text">
            <HeaderNavButtons onItemClick={() => setMobileMenuOpen(false)} />
          </ul>
          <div className="mt-4 flex items-center justify-between border-t border-olive-deep/10 pt-4">
            <LanguageToggle />
          </div>
        </div>
      )}
    </header>
  );
}
