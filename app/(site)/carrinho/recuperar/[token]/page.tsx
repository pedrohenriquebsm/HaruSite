import type { Metadata } from "next";
import RecoveryRestore from "@/app/_components/recoveryRestore";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "HARU — Recuperar sacola",
  description: "Restaure os itens que você deixou na sacola da HARU.",
  robots: { index: false, follow: false },
};

export default async function RecoveryPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <main className="w-full">
      <RecoveryRestore token={decodeURIComponent(token)} />
    </main>
  );
}
