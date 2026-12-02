"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { usePreferences } from "@/lib/preferences";
import { AUTH_COPY } from "@/lib/authCopy";
import {
  MPIN_LENGTH,
  createMpin,
  formatMobile,
  isSessionUnlocked,
  maskMobile,
  normalizePhMobile,
  readStoredAuth,
  safeNextPath,
  saveAccountProfile,
  unlockSession,
  verifyMpin,
} from "@/lib/auth";
import { usePinAttempts } from "@/components/AppLockGate";
import { LhuiLogoMark } from "@/components/LhuiLogoMark";
import { MpinPad } from "@/components/MpinPad";
import { SmsOtpStep, type SmsOtpPurpose } from "@/components/SmsOtpStep";

type LoginStep = "mobile" | "otp" | "create" | "confirm" | "enter";

export function LoginClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const modeParam = searchParams.get("mode");
  const nextPath = safeNextPath(nextParam);
  const signupHref = nextParam
    ? `/signup?next=${encodeURIComponent(nextPath)}`
    : "/signup";

  const { lang } = usePreferences();
  const c = AUTH_COPY[lang];

  const [step, setStep] = useState<LoginStep>("mobile");
  const [otpPurpose, setOtpPurpose] = useState<SmsOtpPurpose>("login");
  const [mobileInput, setMobileInput] = useState("");
  const [mobile, setMobile] = useState<string | null>(null);
  const [storedName, setStoredName] = useState<string | null>(null);
  const [smsVerifiedAt, setSmsVerifiedAt] = useState<string | undefined>(
    undefined
  );
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [shaking, setShaking] = useState(false);
  const busy = useRef(false);
  const attempts = usePinAttempts();

  // Returning user on this device: go straight to MPIN (or SMS reset if mode=reset).
  useEffect(() => {
    const stored = readStoredAuth();
    if (isSessionUnlocked() && stored && modeParam !== "reset") {
      router.replace(nextPath);
      return;
    }
    if (stored) {
      setMobile(stored.mobile);
      setMobileInput(formatMobile(stored.mobile));
      setStoredName(stored.fullName ?? null);
      setAgreed(true);
      if (modeParam === "reset") {
        setOtpPurpose("reset");
        setStep("otp");
      } else {
        setStep("enter");
      }
    }
  }, [modeParam, nextPath, router]);

  const finish = (m: string, verifiedAt?: string) => {
    unlockSession();
    saveAccountProfile({
      mobile: formatMobile(m),
      ...(verifiedAt ? { smsVerifiedAt: verifiedAt } : {}),
    });
    router.replace(nextPath);
  };

  const shake = (message: string) => {
    setError(message);
    setShaking(true);
    window.setTimeout(() => {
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
    if (stored && stored.mobile === normalized) {
      // Returning user on this device unlocks quickly with MPIN
      setStoredName(stored.fullName ?? null);
      setStep("enter");
    } else {
      // New or unknown mobile number requires SMS OTP verification first
      setStoredName(null);
      setOtpPurpose("login");
      setStep("otp");
    }
  };

  const handleOtpVerified = (verifiedAt: string) => {
    setSmsVerifiedAt(verifiedAt);
    setPin("");
    setFirstPin("");
    setError(null);
    setStep("create");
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
        await createMpin(mobile, next, {
          smsVerifiedAt: smsVerifiedAt ?? new Date().toISOString(),
        });
        attempts.reset();
        finish(mobile, smsVerifiedAt ?? new Date().toISOString());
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

  const headingTitle =
    step === "mobile"
      ? c.loginTitle
      : step === "otp"
        ? otpPurpose === "reset"
          ? c.otpResetTitle
          : c.otpTitle
        : step === "create"
          ? c.createTitle
          : step === "confirm"
            ? c.confirmTitle
            : c.enterTitle;

  const headingSubtitle =
    step === "mobile"
      ? c.loginSubtitle
      : step === "otp"
        ? c.otpSubtitle
        : step === "create"
          ? c.createSubtitle
          : step === "confirm"
            ? c.confirmSubtitle
            : storedName
              ? `${c.welcomeBack}, ${storedName}`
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
              setFirstPin("");
              setError(null);
            }}
            className="inline-flex items-center gap-0.5 text-[13px] font-medium text-[#0b3d75]"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{c.changeNumber}</span>
          </button>
        )}
      </header>

      {/* Mode switcher on mobile step */}
      {step === "mobile" && (
        <div className="mt-3 grid grid-cols-2 rounded-[12px] border border-[#d9e3ed] bg-white/80 p-1 text-[13px] font-semibold">
          <span
            aria-current="page"
            className="flex h-9 items-center justify-center rounded-[9px] bg-[#0b3d75] text-white shadow-xs"
          >
            {c.loginTab}
          </span>
          <Link
            href={signupHref}
            className="flex h-9 items-center justify-center rounded-[9px] text-[#63738c] transition hover:text-[#0b3d75]"
          >
            {c.signupTab}
          </Link>
        </div>
      )}

      <div className="mt-6 flex flex-col items-center text-center">
        <LhuiLogoMark size={56} />
        <h1 className="mt-4 text-[24px] font-bold leading-tight tracking-tight text-[#0f1729]">
          {headingTitle}
        </h1>
        <p className="mt-1 text-[13px] leading-[19px] text-[#63738c]">
          {headingSubtitle}
        </p>
        {step !== "mobile" && mobile && (
          <p className="mt-1 text-[12px] font-semibold text-[#0b3d75] tabular-nums">
            {maskMobile(mobile)}
          </p>
        )}
      </div>

      {step === "mobile" && (
        <form onSubmit={handleMobileSubmit} className="mt-7 flex flex-1 flex-col">
          <div className="flex items-center justify-between">
            <label
              htmlFor="login-mobile"
              className="text-[12px] font-semibold text-[#63738c]"
            >
              {c.mobileLabel}
            </label>
            {!mobileInput && (
              <button
                type="button"
                onClick={() => {
                  setMobileInput("0917 555 0142");
                  setError(null);
                }}
                className="text-[11.5px] font-semibold text-[#0b3d75] hover:underline"
              >
                {c.useDemoNumber}
              </button>
            )}
          </div>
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
              <Link
                href="/terms"
                className="font-semibold text-[#0b3d75] underline underline-offset-2"
              >
                {c.terms}
              </Link>{" "}
              {c.agreeAnd}{" "}
              <Link
                href="/privacy"
                className="font-semibold text-[#0b3d75] underline underline-offset-2"
              >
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
            <p className="mt-3.5 text-center text-[12.5px] text-[#63738c]">
              {c.noAccountPrompt}{" "}
              <Link
                href={signupHref}
                className="font-semibold text-[#0b3d75] hover:underline"
              >
                {c.createAccountLink}
              </Link>
            </p>
            <p className="mt-2 text-center text-[11px] text-[#8c9eb2]">
              {c.demoNote}
            </p>
          </div>
        </form>
      )}

      {step === "otp" && mobile && (
        <SmsOtpStep
          key={`${otpPurpose}:${mobile}`}
          mobile={mobile}
          purpose={otpPurpose}
          lang={lang}
          onVerified={handleOtpVerified}
        />
      )}

      {(step === "create" || step === "confirm" || step === "enter") && (
        <div className="mt-8 flex flex-col items-center">
          <MpinPad
            value={pin}
            onChange={(v) => void handlePinChange(v)}
            shaking={shaking}
            disabled={step === "enter" && attempts.coolingDown}
            deleteLabel={c.deleteKey}
          />
          <p
            role="alert"
            className="mt-4 min-h-[18px] text-center text-[13px] font-medium text-[#D70015]"
          >
            {step === "enter" && attempts.coolingDown
              ? c.cooldown.replace("{sec}", String(attempts.secondsLeft))
              : error}
          </p>
          {step === "enter" && (
            <button
              type="button"
              onClick={() => {
                attempts.reset();
                setPin("");
                setFirstPin("");
                setError(null);
                setOtpPurpose("reset");
                setStep("otp");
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
