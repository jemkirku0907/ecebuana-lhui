"use client";

import Link from "next/link";
import { usePreferences } from "@/lib/preferences";
import { AUTH_COPY } from "@/lib/authCopy";

/** "By continuing, you agree to eLhui's Terms and Conditions and Privacy Policy." */
export function LegalLinks({ className = "" }: { className?: string }) {
  const { lang } = usePreferences();
  const c = AUTH_COPY[lang];
  return (
    <p className={`text-center text-[11px] leading-[16px] text-[#8c9eb2] ${className}`}>
      {c.footerAgree}{" "}
      <Link href="/terms" className="font-semibold text-[#0b3d75] underline underline-offset-2">
        {c.terms}
      </Link>{" "}
      {c.agreeAnd}{" "}
      <Link href="/privacy" className="font-semibold text-[#0b3d75] underline underline-offset-2">
        {c.privacy}
      </Link>
      .
    </p>
  );
}
