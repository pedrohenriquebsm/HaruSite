import React from "react";
import Header from "../_components/header/header";
import Footer from "../_components/footer/footer";

export default function NavigationLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <div className="flex flex-1 flex-col">{children}</div>
      <Footer />
    </div>
  );
}