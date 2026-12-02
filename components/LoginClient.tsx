"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { usePreferences } from "@/lib/preferences";
import { AUTH_COPY } from "@/lib/authCopy";
import {
  MPIN_LENGTH,
  clearStoredAuth,
  createMpin,
  formatMobile,
  isSessionUnlocked,
  maskMobile,
  normalizePhMobile,
  readStoredAuth,
  safeNextPath,
  unlockSession,
  verifyMpin,
} from "@/lib/auth";
import { usePinAttempts } from "@/components/AppLockGate";
import { LhuiLogoMark } from "@/components/LhuiLogoMark";
import { MpinPad } from "@/components/MpinPad";

type LoginStep = "mobile" | "create" | "confirm" | "enter";

const ACCOUNT_STORAGE_KEY = "lhui.account.v1";

function saveMobileToProfile(mobile: string) {
  try {
    const raw = localStorage.getItem(ACCOUNT_STORAGE_KEY);
    const profile = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    localStorage.setItem(
      ACCOUNT_STORAGE_KEY,
      JSON.stringify({ ...profile, mobile: formatMobile(mobile) })
    );
  } catch {
    // Ignore
  }
}

export function LoginClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));
  const { lang } = usePreferences();
  const c = AUTH_COPY[lang];

  const [step, setStep] = useState<LoginStep>("mobile");
  const [mobileInput, setMobileInput] = useState("0917 555 0142");
  const [mobile, setMobile] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [shaking, setShaking] = useState(false);
  const busy = useRef(false);
  const attempts = usePinAttempts();

  // Already logged in on this device: go straight to the MPIN step.
  useEffect(() => {
    if (isSessionUnlocked() && readStoredAuth()) {
      router.replace(nextPath);
      return;
    }
    const stored = readStoredAuth();
    if (stored) {
      setMobile(stored.mobile);
      setMobileInput(formatMobile(stored.mobile));
      setAgreed(true);
      setStep("enter");
    }
  }, [nextPath, router]);

  const finish = (m: string) => {
    unlockSession();
    saveMobileToProfile(m);
    router.replace(nextPath);
  };

  const shake = (message: string) => {
    setError(message);
    setShaking(true);
    setTimeout(() => {
      setShaking(false);
      setPin("");
    }, 440);
  };

  const handleMobileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizePhMobile(mobileInput);
    if (!normalized) {
      setError(c.mobileInvalid);
      return;
    }
    if (!agreed) {
      setError(c.agreeRequired);
      return;
    }
    setError(null);
    setMobile(normalized);
    setPin("");
    const stored = readStoredAuth();
    setStep(stored && stored.mobile === normalized ? "enter" : "create");
  };

  const handlePinChange = async (next: string) => {
    setPin(next);
    if (next.length < MPIN_LENGTH || busy.current || !mobile) return;
    busy.current = true;
    try {
      if (step === "create") {
        setFirstPin(next);
        setPin("");
        setError(null);
        setStep("confirm");
      } else if (step === "confirm") {
        if (next !== firstPin) {
          setFirstPin("");
          setStep("create");
          shake(c.mismatch);
          return;
        }
        await createMpin(mobile, next);
        attempts.reset();
        finish(mobile);
      } else if (step === "enter") {
        if (attempts.coolingDown) return;
        if (await verifyMpin(next)) {
          attempts.reset();
          finish(mobile);
        } else {
          const left = attempts.fail();
          shake(left > 0 ? c.wrongPin.replace("{left}", String(left)) : "");
        }
      }
    } finally {
      busy.current = false;
    }
  };

  const pinTitle =
    step === "create" ? c.createTitle : step === "confirm" ? c.confirmTitle : c.enterTitle;
  const pinSubtitle =
    step === "create"
      ? c.createSubtitle
      : step === "confirm"
        ? c.confirmSubtitle
        : c.enterSubtitle;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[390px] flex-col bg-gradient-to-b from-[#eaf1f9] to-[#f8fafc] px-6 pb-8 pt-5">
      <header className="flex h-9 items-center">
        {step === "mobile" ? (
          <Link
            href="/"
            className="inline-flex items-center gap-0.5 text-[13px] font-medium text-[#0b3d75]"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Back</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => {
              setStep("mobile");
              setPin("");
              setError(null);
            }}
            className="inline-flex items-center gap-0.5 text-[13px] font-medium text-[#0b3d75]"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{c.changeNumber}</span>
          </button>
        )}
      </header>

      <div className="mt-6 flex flex-col items-center text-center">
        <LhuiLogoMark size={56} />
        <h1 className="mt-4 text-[24px] font-bold leading-tight tracking-tight text-[#0f1729]">
          {step === "mobile" ? c.loginTitle : pinTitle}
        </h1>
        <p className="mt-1 text-[13px] leading-[19px] text-[#63738c]">
          {step === "mobile" ? c.loginSubtitle : pinSubtitle}
        </p>
        {step !== "mobile" && mobile && (
          <p className="mt-1 text-[12px] font-semibold text-[#0b3d75] tabular-nums">
            {maskMobile(mobile)}
          </p>
        )}
      </div>

      {step === "mobile" ? (
        <form onSubmit={handleMobileSubmit} className="mt-8 flex flex-1 flex-col">
          <label htmlFor="login-mobile" className="text-[12px] font-semibold text-[#63738c]">
            {c.mobileLabel}
          </label>
          <input
            id="login-mobile"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={16}
            value={mobileInput}
            onChange={(e) => {
              setMobileInput(e.target.value);
              setError(null);
            }}
            placeholder="09XX XXX XXXX"
            className="mt-1.5 min-h-[50px] w-full rounded-[12px] border border-[#d9e3ed] bg-white px-4 text-[16px] text-[#0f1729] tabular-nums outline-none focus:border-[#0b3d75]"
          />

          <label className="mt-4 flex items-start gap-2.5 text-[12.5px] leading-[18px] text-[#475569]">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => {
                setAgreed(e.target.checked);
                setError(null);
              }}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#0b3d75]"
            />
            <span>
              {c.agreePrefix}{" "}
              <Link href="/terms" className="font-semibold text-[#0b3d75] underline underline-offset-2">
                {c.terms}
              </Link>{" "}
              {c.agreeAnd}{" "}
              <Link href="/privacy" className="font-semibold text-[#0b3d75] underline underline-offset-2">
                {c.privacy}
              </Link>
              .
            </span>
          </label>

          {error && (
            <p role="alert" className="mt-3 text-[12px] font-semibold text-[#D70015]">
              {error}
            </p>
          )}

          <div className="mt-auto pt-8">
            <button
              type="submit"
              className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#0b3d75] text-[14px] font-semibold text-white shadow-sm transition hover:bg-[#0B5ED7]"
            >
              <span>{c.continue}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <p className="mt-3 text-center text-[11px] text-[#8c9eb2]">{c.demoNote}</p>
          </div>
        </form>
      ) : (
        <div className="mt-8 flex flex-col items-center">
          <MpinPad
            value={pin}
            onChange={(v) => void handlePinChange(v)}
            shaking={shaking}
            disabled={step === "enter" && attempts.coolingDown}
            deleteLabel={c.deleteKey}
          />
          <p role="alert" className="mt-4 min-h-[18px] text-center text-[13px] font-medium text-[#D70015]">
            {step === "enter" && attempts.coolingDown
              ? c.cooldown.replace("{sec}", String(attempts.secondsLeft))
              : error}
          </p>
          {step === "enter" && (
            <button
              type="button"
              onClick={() => {
                clearStoredAuth();
                attempts.reset();
                setPin("");
                setError(null);
                setStep("create");
              }}
              className="mt-2 text-[13px] font-semibold text-[#0b3d75] hover:underline"
            >
              {c.forgot}
            </button>
          )}
        </div>
      )}
    </main>
  );
}
