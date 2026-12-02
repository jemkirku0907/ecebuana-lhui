"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { AUTH_COPY } from "@/lib/authCopy";
import {
  OTP_LENGTH,
  OTP_RESEND_COOLDOWN_SEC,
  OTP_TTL_MS,
  maskMobile,
} from "@/lib/auth";
import { apiUrl } from "@/lib/basePath";
import type { SupportedLocale } from "@/lib/demoData";

export type SmsOtpPurpose = "signup" | "login" | "reset";

interface SmsOtpStepProps {
  mobile: string; // normalized 09XXXXXXXXX
  purpose: SmsOtpPurpose;
  lang: SupportedLocale;
  onVerified: (verifiedAt: string) => void;
}

interface LocalFallbackChallenge {
  code: string;
  expiresAt: number;
  attempts: number;
}

function generateClientDemoOtp(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100_000 + (arr[0] % 900_000));
}

function formatCountdown(totalSec: number): string {
  const clamped = Math.max(0, totalSec);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function SmsOtpStep({
  mobile,
  purpose,
  lang,
  onVerified,
}: SmsOtpStepProps) {
  const c = AUTH_COPY[lang];
  const [digits, setDigits] = useState<string[]>(() =>
    Array.from({ length: OTP_LENGTH }, () => "")
  );
  const [sending, setSending] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);

  const [mode, setMode] = useState<"sms" | "demo">("demo");
  const [provider, setProvider] = useState<string>("demo");
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [localChallenge, setLocalChallenge] =
    useState<LocalFallbackChallenge | null>(null);

  const [resendLeft, setResendLeft] = useState(OTP_RESEND_COOLDOWN_SEC);
  const [expiresAt, setExpiresAt] = useState<number>(Date.now() + OTP_TTL_MS);
  const [now, setNow] = useState<number>(() => Date.now());

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const initialSentRef = useRef(false);
  const verifyBusyRef = useRef(false);

  const triggerShake = useCallback((msg: string) => {
    setError(msg);
    setShaking(true);
    window.setTimeout(() => {
      setShaking(false);
    }, 440);
  }, []);

  const requestOtp = useCallback(async () => {
    setSending(true);
    setError(null);
    setFallbackNotice(null);
    setDigits(Array.from({ length: OTP_LENGTH }, () => ""));

    const startClientFallback = () => {
      const code = generateClientDemoOtp();
      const exp = Date.now() + OTP_TTL_MS;
      setMode("demo");
      setProvider("demo-offline");
      setDemoCode(code);
      setChallengeToken(null);
      setLocalChallenge({ code, expiresAt: exp, attempts: 0 });
      setExpiresAt(exp);
      setResendLeft(OTP_RESEND_COOLDOWN_SEC);
    };

    try {
      const res = await fetch(apiUrl("/api/auth/otp/send"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile, purpose }),
      });

      // Static export (AWS Amplify) has no /api routes -> fall back gracefully
      if (res.status === 404 || res.status === 405) {
        startClientFallback();
        return;
      }

      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        mode?: "sms" | "demo";
        provider?: string;
        challengeToken?: string;
        expiresInSec?: number;
        demoCode?: string;
        fallbackNotice?: string;
        error?: string;
      } | null;

      if (!res.ok || !json?.ok || !json.challengeToken) {
        setError(json?.error || "Unable to send SMS code. Please try again.");
        setResendLeft(5);
        return;
      }

      setMode(json.mode ?? "demo");
      setProvider(json.provider ?? "demo");
      setDemoCode(json.demoCode ?? null);
      setFallbackNotice(json.fallbackNotice ?? null);
      setChallengeToken(json.challengeToken);
      setLocalChallenge(null);
      setExpiresAt(Date.now() + (json.expiresInSec ?? 300) * 1000);
      setResendLeft(OTP_RESEND_COOLDOWN_SEC);
    } catch {
      // Offline or unreachable API -> client-side demo OTP fallback
      startClientFallback();
    } finally {
      setSending(false);
      window.setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 60);
    }
  }, [mobile, purpose]);

  useEffect(() => {
    if (initialSentRef.current) return;
    initialSentRef.current = true;
    void requestOtp();
  }, [requestOtp]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(Date.now());
      setResendLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const secondsToExpiry = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const isExpired = !sending && secondsToExpiry === 0;
  const codeValue = digits.join("");

  const submitVerification = useCallback(
    async (codeToVerify: string) => {
      if (verifyBusyRef.current || sending) return;
      if (!/^\d{6}$/.test(codeToVerify)) {
        triggerShake(c.otpInvalidFormat);
        return;
      }
      if (isExpired) {
        triggerShake(c.otpExpired);
        return;
      }

      verifyBusyRef.current = true;
      setVerifying(true);
      setError(null);

      try {
        if (localChallenge) {
          if (Date.now() > localChallenge.expiresAt) {
            triggerShake(c.otpExpired);
            return;
          }
          if (localChallenge.attempts >= 5) {
            triggerShake(c.otpExpired);
            return;
          }
          if (codeToVerify === localChallenge.code) {
            onVerified(new Date().toISOString());
            return;
          }
          const nextAttempts = localChallenge.attempts + 1;
          const left = Math.max(0, 5 - nextAttempts);
          setLocalChallenge({ ...localChallenge, attempts: nextAttempts });
          setDigits(Array.from({ length: OTP_LENGTH }, () => ""));
          triggerShake(
            left > 0
              ? c.otpWrongCode.replace("{left}", String(left))
              : c.otpExpired
          );
          inputRefs.current[0]?.focus();
          return;
        }

        if (!challengeToken) {
          triggerShake(c.otpExpired);
          return;
        }

        const res = await fetch(apiUrl("/api/auth/otp/verify"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mobile,
            code: codeToVerify,
            purpose,
            challengeToken,
          }),
        });

        const json = (await res.json().catch(() => null)) as {
          verified?: boolean;
          verifiedAt?: string;
          attemptsLeft?: number;
          error?: string;
        } | null;

        if (res.ok && json?.verified) {
          onVerified(json.verifiedAt ?? new Date().toISOString());
          return;
        }

        setDigits(Array.from({ length: OTP_LENGTH }, () => ""));
        triggerShake(
          json?.error ||
            c.otpWrongCode.replace(
              "{left}",
              String(json?.attemptsLeft ?? 1)
            )
        );
        inputRefs.current[0]?.focus();
      } catch {
        triggerShake("Network error while verifying code. Try again.");
      } finally {
        verifyBusyRef.current = false;
        setVerifying(false);
      }
    },
    [
      c.otpExpired,
      c.otpInvalidFormat,
      c.otpWrongCode,
      challengeToken,
      isExpired,
      localChallenge,
      mobile,
      onVerified,
      purpose,
      sending,
      triggerShake,
    ]
  );

  const applyCodeString = (raw: string) => {
    const cleaned = raw.replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (!cleaned) return;
    const next = Array.from({ length: OTP_LENGTH }, (_, i) => cleaned[i] ?? "");
    setDigits(next);
    setError(null);
    const focusIdx = Math.min(cleaned.length, OTP_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();
    if (cleaned.length === OTP_LENGTH) {
      void submitVerification(cleaned);
    }
  };

  const handleDigitChange = (idx: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, "");
    if (cleaned.length > 1) {
      applyCodeString(cleaned);
      return;
    }
    const next = [...digits];
    next[idx] = cleaned;
    setDigits(next);
    setError(null);

    if (cleaned && idx < OTP_LENGTH - 1) {
      inputRefs.current[idx + 1]?.focus();
    }
    const joined = next.join("");
    if (joined.length === OTP_LENGTH) {
      void submitVerification(joined);
    }
  };

  const handleKeyDown = (
    idx: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !digits[idx] && idx > 0) {
      const next = [...digits];
      next[idx - 1] = "";
      setDigits(next);
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === "ArrowLeft" && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === "ArrowRight" && idx < OTP_LENGTH - 1) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  return (
    <div className="mt-6 flex flex-1 flex-col">
      {/* Live SMS confirmation or In-App Demo SMS notification */}
      {sending ? (
        <div className="flex items-center justify-center gap-2 rounded-[14px] border border-[#d9e3ed] bg-white px-4 py-3 text-[12.5px] font-medium text-[#475569]">
          <RefreshCw className="h-4 w-4 animate-spin text-[#0b3d75]" />
          <span>{c.otpSending}</span>
        </div>
      ) : mode === "demo" && demoCode ? (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-up rounded-[14px] border border-[#0b3d75]/20 bg-white p-3.5 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0b3d75]/10 text-[#0b3d75]">
                <MessageSquare className="h-3.5 w-3.5" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#0b3d75]">
                  {c.otpDemoSender}
                </p>
                <p className="text-[11px] text-[#63738c] tabular-nums">
                  To {maskMobile(mobile)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => applyCodeString(demoCode)}
              disabled={verifying}
              className="rounded-lg bg-[#edf5ff] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#0b3d75] transition hover:bg-[#dcebff] disabled:opacity-50"
            >
              {c.otpDemoAutofill}
            </button>
          </div>
          <p className="mt-2.5 text-[12.5px] leading-[18px] text-[#1e293b]">
            {c.otpDemoBodyPrefix}{" "}
            <strong className="font-mono text-[15px] font-bold tracking-[0.12em] text-[#0b3d75] tabular-nums">
              {demoCode}
            </strong>
            .
          </p>
          {fallbackNotice && (
            <p className="mt-1 text-[11px] text-[#63738c]">{fallbackNotice}</p>
          )}
        </div>
      ) : (
        <div className="flex items-center justify-center gap-2 rounded-[14px] border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12px] font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            {c.otpSentLive.replace("{mobile}", maskMobile(mobile))}
            {provider !== "demo" ? ` (${provider})` : ""}
          </span>
        </div>
      )}

      {/* 6-digit OTP Boxes */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitVerification(codeValue);
        }}
        className="mt-6 flex flex-1 flex-col"
      >
        <div
          className={`grid grid-cols-6 gap-2 ${shaking ? "animate-pin-shake" : ""}`}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData("text");
            if (pasted) {
              e.preventDefault();
              applyCodeString(pasted);
            }
          }}
        >
          {digits.map((digit, idx) => (
            <input
              key={idx}
              ref={(el) => {
                inputRefs.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete={idx === 0 ? "one-time-code" : "off"}
              maxLength={6}
              disabled={sending || verifying}
              aria-label={`SMS code digit ${idx + 1} of ${OTP_LENGTH}`}
              value={digit}
              onChange={(e) => handleDigitChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              className="h-[54px] w-full rounded-[12px] border border-[#d9e3ed] bg-white text-center text-[20px] font-bold text-[#0f1729] tabular-nums outline-none transition focus:border-[#0b3d75] focus:ring-2 focus:ring-[#0b3d75]/15 disabled:opacity-50"
            />
          ))}
        </div>

        {/* Expiry & Resend row */}
        <div className="mt-4 flex items-center justify-between text-[12px]">
          <span
            className={`font-medium tabular-nums ${
              isExpired ? "text-[#D70015]" : "text-[#63738c]"
            }`}
          >
            {isExpired
              ? c.otpExpired
              : c.otpExpiresIn.replace(
                  "{time}",
                  formatCountdown(secondsToExpiry)
                )}
          </span>
          <button
            type="button"
            disabled={sending || resendLeft > 0}
            onClick={() => void requestOtp()}
            className="font-semibold text-[#0b3d75] transition hover:underline disabled:cursor-not-allowed disabled:text-[#8c9eb2] disabled:no-underline tabular-nums"
          >
            {resendLeft > 0
              ? c.otpResendIn.replace("{sec}", String(resendLeft))
              : c.otpResend}
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 text-center text-[12.5px] font-semibold text-[#D70015]"
          >
            {error}
          </p>
        )}

        <div className="mt-auto pt-8">
          <button
            type="submit"
            disabled={sending || verifying || codeValue.length < OTP_LENGTH}
            className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#0b3d75] text-[14px] font-semibold text-white shadow-sm transition hover:bg-[#0B5ED7] disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{verifying ? c.otpVerifying : c.otpVerifyCta}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
