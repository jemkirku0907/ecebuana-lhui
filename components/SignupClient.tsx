"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  CreditCard,
  Mail,
  MapPin,
  Phone,
  User,
} from "lucide-react";
import { usePreferences } from "@/lib/preferences";
import { AUTH_COPY } from "@/lib/authCopy";
import { SAMPLE_BRANCHES } from "@/lib/branches";
import {
  DEFAULT_DEMO_CARD_ID,
  MPIN_LENGTH,
  createMpin,
  formatMobile,
  isSessionUnlocked,
  isValidBirthdate,
  isValidEmail,
  maskMobile,
  normalize24kCardNumber,
  normalizePhMobile,
  readStoredAuth,
  safeNextPath,
  saveAccountProfile,
  unlockSession,
} from "@/lib/auth";
import { usePinAttempts } from "@/components/AppLockGate";
import { LhuiLogoMark } from "@/components/LhuiLogoMark";
import { MpinPad } from "@/components/MpinPad";
import { SmsOtpStep } from "@/components/SmsOtpStep";

type SignupStep = "profile" | "otp" | "create" | "confirm";

export function SignupClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const nextPath = safeNextPath(nextParam);
  const loginHref = nextParam
    ? `/login?next=${encodeURIComponent(nextPath)}`
    : "/login";

  const { lang, selectedBranchId, setSelectedBranchId, markHasSavedData } =
    usePreferences();
  const c = AUTH_COPY[lang];
  const attempts = usePinAttempts();

  const [step, setStep] = useState<SignupStep>("profile");
  const [fullName, setFullName] = useState("");
  const [mobileInput, setMobileInput] = useState("");
  const [email, setEmail] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [cardInput, setCardInput] = useState("");
  const [address, setAddress] = useState("");
  const [preferredBranchId, setPreferredBranchId] = useState(selectedBranchId);
  const [agreed, setAgreed] = useState(false);

  const [mobile, setMobile] = useState<string | null>(null);
  const [resolvedCard, setResolvedCard] = useState<string>(DEFAULT_DEMO_CARD_ID);
  const [cardAutoAssigned, setCardAutoAssigned] = useState<boolean>(true);
  const [smsVerifiedAt, setSmsVerifiedAt] = useState<string>("");

  const [pin, setPin] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [shaking, setShaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    setPreferredBranchId(selectedBranchId);
  }, [selectedBranchId]);

  useEffect(() => {
    if (isSessionUnlocked() && readStoredAuth()) {
      router.replace(nextPath);
    }
  }, [nextPath, router]);

  const shake = (message: string) => {
    setError(message);
    setShaking(true);
    window.setTimeout(() => {
      setShaking(false);
      setPin("");
    }, 440);
  };

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setError(c.fullNameInvalid);
      return;
    }

    const normalizedMobile = normalizePhMobile(mobileInput);
    if (!normalizedMobile) {
      setError(c.mobileInvalid);
      return;
    }

    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      setError(c.emailInvalid);
      return;
    }

    if (birthdate.trim() && !isValidBirthdate(birthdate)) {
      setError(c.birthdateInvalid);
      return;
    }

    let finalCard = DEFAULT_DEMO_CARD_ID;
    let autoAssigned = true;
    if (cardInput.trim()) {
      const normalizedCard = normalize24kCardNumber(cardInput);
      if (!normalizedCard) {
        setError(c.cardNumberInvalid);
        return;
      }
      finalCard = normalizedCard;
      autoAssigned = false;
    }

    if (!agreed) {
      setError(c.agreeRequired);
      return;
    }

    setError(null);
    setMobile(normalizedMobile);
    setResolvedCard(finalCard);
    setCardAutoAssigned(autoAssigned);
    setStep("otp");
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
        const trimmedName = fullName.trim();
        const trimmedEmail = email.trim();
        await createMpin(mobile, next, {
          smsVerifiedAt: smsVerifiedAt || new Date().toISOString(),
          fullName: trimmedName,
          email: trimmedEmail,
          cardNumber: resolvedCard,
        });
        saveAccountProfile({
          fullName: trimmedName,
          mobile: formatMobile(mobile),
          email: trimmedEmail,
          cardNumber: resolvedCard,
          cardAutoAssigned,
          birthdate: birthdate.trim(),
          address: address.trim(),
          preferredBranchId,
          smsVerifiedAt: smsVerifiedAt || new Date().toISOString(),
          createdAt: new Date().toISOString(),
        });
        setSelectedBranchId(preferredBranchId);
        markHasSavedData();
        attempts.reset();
        unlockSession();
        router.replace(nextPath);
      }
    } finally {
      busy.current = false;
    }
  };

  const stepNumber = step === "profile" ? 1 : step === "otp" ? 2 : 3;

  const headerTitle =
    step === "profile"
      ? c.signupTitle
      : step === "otp"
        ? c.otpTitle
        : step === "create"
          ? c.createTitle
          : c.confirmTitle;

  const headerSubtitle =
    step === "profile"
      ? c.signupSubtitle
      : step === "otp"
        ? c.otpSubtitle
        : step === "create"
          ? c.createSubtitle
          : c.confirmSubtitle;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[390px] flex-col bg-gradient-to-b from-[#eaf1f9] to-[#f8fafc] px-6 pb-8 pt-5">
      <header className="flex h-9 items-center justify-between">
        {step === "profile" ? (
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
              setStep(step === "otp" ? "profile" : "otp");
              setPin("");
              setFirstPin("");
              setError(null);
            }}
            className="inline-flex items-center gap-0.5 text-[13px] font-medium text-[#0b3d75]"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{c.editDetails}</span>
          </button>
        )}
        <span className="text-[12px] font-medium text-[#8c9eb2]">
          {c.stepOf.replace("{step}", String(stepNumber)).replace("{total}", "3")}
        </span>
      </header>

      {/* Mode switcher on step 1 */}
      {step === "profile" && (
        <div className="mt-3 grid grid-cols-2 rounded-[12px] border border-[#d9e3ed] bg-white/80 p-1 text-[13px] font-semibold">
          <Link
            href={loginHref}
            className="flex h-9 items-center justify-center rounded-[9px] text-[#63738c] transition hover:text-[#0b3d75]"
          >
            {c.loginTab}
          </Link>
          <span
            aria-current="page"
            className="flex h-9 items-center justify-center rounded-[9px] bg-[#0b3d75] text-white shadow-xs"
          >
            {c.signupTab}
          </span>
        </div>
      )}

      <div className="mt-5 flex flex-col items-center text-center">
        <LhuiLogoMark size={48} />
        <h1 className="mt-3 text-[22px] font-bold leading-tight tracking-tight text-[#0f1729]">
          {headerTitle}
        </h1>
        <p className="mt-1 text-[13px] leading-[19px] text-[#63738c]">
          {headerSubtitle}
        </p>
        {step !== "profile" && mobile && (
          <p className="mt-1 text-[12.5px] font-semibold text-[#0b3d75] tabular-nums">
            {maskMobile(mobile)}
          </p>
        )}
      </div>

      {step === "profile" && (
        <form
          onSubmit={handleProfileSubmit}
          className="mt-5 flex flex-1 flex-col gap-4"
        >
          {/* Personal Details Section */}
          <section className="space-y-3 rounded-[14px] border border-[#d9e3ed] bg-white p-4 shadow-xs">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.63px] text-[#8c9eb2]">
              {c.personalSection}
            </p>

            <div>
              <label
                htmlFor="signup-fullname"
                className="flex items-center gap-1.5 text-[12px] font-semibold text-[#475569]"
              >
                <User className="h-3.5 w-3.5 text-[#0b3d75]" />
                <span>{c.fullNameLabel}</span>
              </label>
              <input
                id="signup-fullname"
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setError(null);
                }}
                placeholder={c.fullNamePlaceholder}
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[#d9e3ed] bg-[#f8fafc] px-3.5 text-[14px] text-[#0f1729] outline-none focus:border-[#0b3d75] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="signup-mobile"
                className="flex items-center gap-1.5 text-[12px] font-semibold text-[#475569]"
              >
                <Phone className="h-3.5 w-3.5 text-[#0b3d75]" />
                <span>{c.mobileLabel}</span>
              </label>
              <input
                id="signup-mobile"
                type="tel"
                inputMode="tel"
                required
                autoComplete="tel"
                maxLength={16}
                value={mobileInput}
                onChange={(e) => {
                  setMobileInput(e.target.value);
                  setError(null);
                }}
                placeholder="09XX XXX XXXX"
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[#d9e3ed] bg-[#f8fafc] px-3.5 text-[14px] text-[#0f1729] tabular-nums outline-none focus:border-[#0b3d75] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="signup-email"
                className="flex items-center gap-1.5 text-[12px] font-semibold text-[#475569]"
              >
                <Mail className="h-3.5 w-3.5 text-[#0b3d75]" />
                <span>{c.emailLabel}</span>
              </label>
              <input
                id="signup-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                placeholder={c.emailPlaceholder}
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[#d9e3ed] bg-[#f8fafc] px-3.5 text-[14px] text-[#0f1729] outline-none focus:border-[#0b3d75] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="signup-birthdate"
                className="flex items-center justify-between text-[12px] font-semibold text-[#475569]"
              >
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#0b3d75]" />
                  <span>{c.birthdateLabel}</span>
                </span>
                <span className="text-[11px] font-normal text-[#8c9eb2]">
                  {c.optionalTag}
                </span>
              </label>
              <input
                id="signup-birthdate"
                type="date"
                value={birthdate}
                onChange={(e) => {
                  setBirthdate(e.target.value);
                  setError(null);
                }}
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[#d9e3ed] bg-[#f8fafc] px-3.5 text-[14px] text-[#0f1729] tabular-nums outline-none focus:border-[#0b3d75] focus:bg-white"
              />
            </div>
          </section>

          {/* 24K Card & Branch Profile Section */}
          <section className="space-y-3 rounded-[14px] border border-[#d9e3ed] bg-white p-4 shadow-xs">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.63px] text-[#8c9eb2]">
              {c.cardBranchSection}
            </p>

            <div>
              <label
                htmlFor="signup-card"
                className="flex items-center justify-between text-[12px] font-semibold text-[#475569]"
              >
                <span className="flex items-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5 text-[#0b3d75]" />
                  <span>{c.cardNumberLabel}</span>
                </span>
                <span className="text-[11px] font-normal text-[#8c9eb2]">
                  {c.optionalTag}
                </span>
              </label>
              <input
                id="signup-card"
                type="text"
                maxLength={24}
                value={cardInput}
                onChange={(e) => {
                  setCardInput(e.target.value);
                  setError(null);
                }}
                placeholder={c.cardNumberPlaceholder}
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[#d9e3ed] bg-[#f8fafc] px-3.5 font-mono text-[13.5px] text-[#0f1729] tabular-nums outline-none focus:border-[#0b3d75] focus:bg-white"
              />
              <p className="mt-1 text-[11px] leading-[15px] text-[#63738c]">
                {c.cardNumberHint}
              </p>
            </div>

            <div>
              <label
                htmlFor="signup-address"
                className="flex items-center justify-between text-[12px] font-semibold text-[#475569]"
              >
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#0b3d75]" />
                  <span>{c.addressLabel}</span>
                </span>
                <span className="text-[11px] font-normal text-[#8c9eb2]">
                  {c.optionalTag}
                </span>
              </label>
              <input
                id="signup-address"
                type="text"
                autoComplete="street-address"
                maxLength={140}
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  setError(null);
                }}
                placeholder={c.addressPlaceholder}
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[#d9e3ed] bg-[#f8fafc] px-3.5 text-[14px] text-[#0f1729] outline-none focus:border-[#0b3d75] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="signup-branch"
                className="text-[12px] font-semibold text-[#475569]"
              >
                {c.branchLabel}
              </label>
              <select
                id="signup-branch"
                value={preferredBranchId}
                onChange={(e) => setPreferredBranchId(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-[10px] border border-[#d9e3ed] bg-[#f8fafc] px-3 text-[13.5px] text-[#0f1729] outline-none focus:border-[#0b3d75] focus:bg-white"
              >
                {SAMPLE_BRANCHES.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name} ({branch.city})
                  </option>
                ))}
              </select>
            </div>
          </section>

          <label className="flex items-start gap-2.5 text-[12.5px] leading-[18px] text-[#475569]">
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
            <p role="alert" className="text-[12.5px] font-semibold text-[#D70015]">
              {error}
            </p>
          )}

          <div className="mt-auto pt-2">
            <button
              type="submit"
              className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#0b3d75] text-[14px] font-semibold text-white shadow-sm transition hover:bg-[#0B5ED7]"
            >
              <span>{c.sendSmsCode}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <p className="mt-3 text-center text-[12.5px] text-[#63738c]">
              {c.haveAccountPrompt}{" "}
              <Link
                href={loginHref}
                className="font-semibold text-[#0b3d75] hover:underline"
              >
                {c.logInLink}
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
          key={`signup:${mobile}`}
          mobile={mobile}
          purpose="signup"
          lang={lang}
          onVerified={handleOtpVerified}
        />
      )}

      {(step === "create" || step === "confirm") && (
        <div className="mt-8 flex flex-col items-center">
          <MpinPad
            value={pin}
            onChange={(v) => void handlePinChange(v)}
            shaking={shaking}
            deleteLabel={c.deleteKey}
          />
          <p
            role="alert"
            className="mt-4 min-h-[18px] text-center text-[13px] font-medium text-[#D70015]"
          >
            {error}
          </p>
        </div>
      )}
    </main>
  );
}
