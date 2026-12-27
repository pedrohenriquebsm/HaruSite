import type { Metadata } from "next";
import PreferencesForm from "@/app/_components/preferencesForm";
import { verifyEmailPurpose } from "@/app/_lib/emailLinks";
import { isOptedOut, normalizeEmail } from "@/app/_lib/emailPrefs";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "HARU — Preferências de e-mail",
  description: "Escolha quais mensagens da HARU você quer receber.",
  robots: { index: false, follow: false },
};

function pick(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) || "";
}

export default async function PreferencesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const email = normalizeEmail(pick(sp.e));
  const token = pick(sp.t);
  const valid = Boolean(email && verifyEmailPurpose("prefs", email, token));
  const optedOut = valid ? await isOptedOut(email) : false;
  return (
    <main className="w-full">
      <PreferencesForm
        email={email}
        token={token}
        valid={valid}
        initialOptedOut={optedOut}
        fromUnsubscribe={pick(sp.optout) === "1"}
      />
    </main>
  );
}
