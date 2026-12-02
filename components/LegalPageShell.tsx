"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

export const LEGAL_LAST_UPDATED = "December 2, 2026";

export function LegalPageShell({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <main className="mx-auto min-h-dvh w-full max-w-[390px] bg-white px-5 pb-16 pt-4">
      <header className="sticky top-0 -mx-5 flex items-center justify-between border-b border-slate-100 bg-white/95 px-5 py-2.5 backdrop-blur">
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) router.back();
            else router.push("/");
          }}
          className="inline-flex min-h-[36px] items-center gap-0.5 text-[13px] font-medium text-[#0b3d75]"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Back</span>
        </button>
        <nav className="flex gap-3 text-[12px] font-semibold">
          <Link href="/terms" className="text-[#0b3d75] hover:underline">
            Terms
          </Link>
          <Link href="/privacy" className="text-[#0b3d75] hover:underline">
            Privacy
          </Link>
        </nav>
      </header>
      <h1 className="mt-5 text-[24px] font-bold leading-tight tracking-tight text-[#0f1729]">
        {title}
      </h1>
      <p className="mt-1 text-[12px] text-[#8c9eb2]">Last updated: {LEGAL_LAST_UPDATED}</p>
      <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12px] leading-[18px] text-amber-900">
        eLhui is a hackathon concept and is not an official Cebuana Lhuillier
        product. All balances, payments and points in the app are simulated.
        Estimates only; your pawn ticket is the official basis.
      </div>
      <div className="legal-body mt-5 space-y-5 text-[13.5px] leading-[21px] text-[#334155]">
        {children}
      </div>
    </main>
  );
}

export function LegalSection({
  id,
  heading,
  children,
}: {
  id: string;
  heading: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="space-y-2">
      <h2 className="text-[15px] font-bold text-[#0f1729]">{heading}</h2>
      {children}
    </section>
  );
}
