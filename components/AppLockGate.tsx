"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { usePreferences } from "@/lib/preferences";
import { AUTH_COPY } from "@/lib/authCopy";
import {
  MAX_PIN_ATTEMPTS,
  MPIN_LENGTH,
  PIN_COOLDOWN_MS,
  clearStoredAuth,
  isSessionUnlocked,
  maskMobile,
  readStoredAuth,
  unlockSession,
  verifyMpin,
} from "@/lib/auth";
import { LhuiLogoMark } from "@/components/LhuiLogoMark";
import { MpinPad } from "@/components/MpinPad";
import { LegalLinks } from "@/components/LegalLinks";

const ATTEMPTS_KEY = "lhui.auth.failedAttempts";
const COOLDOWN_KEY = "lhui.auth.cooldownUntil";

/** Wrong-MPIN counter with a cooldown that survives page reloads. */
export function usePinAttempts() {
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    try {
      setCooldownUntil(Number(localStorage.getItem(COOLDOWN_KEY) ?? 0) || 0);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [cooldownUntil]);

  const coolingDown = cooldownUntil > now;
  const secondsLeft = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));

  const fail = useCallback((): number => {
    let count = 0;
    try {
      count = Number(localStorage.getItem(ATTEMPTS_KEY) ?? 0) + 1;
      if (count >= MAX_PIN_ATTEMPTS) {
        const until = Date.now() + PIN_COOLDOWN_MS;
        localStorage.setItem(COOLDOWN_KEY, String(until));
        localStorage.setItem(ATTEMPTS_KEY, "0");
        setCooldownUntil(until);
        setNow(Date.now());
        return 0;
      }
      localStorage.setItem(ATTEMPTS_KEY, String(count));
    } catch {
      // Ignore
    }
    return MAX_PIN_ATTEMPTS - count;
  }, []);

  const reset = useCallback(() => {
    try {
      localStorage.removeItem(ATTEMPTS_KEY);
      localStorage.removeItem(COOLDOWN_KEY);
    } catch {
      // Ignore
    }
    setCooldownUntil(0);
  }, []);

  return { fail, reset, coolingDown, secondsLeft };
}

type GateState = "checking" | "locked" | "unlocked";

/**
 * Requires a demo login and the MPIN once per browser session before
 * showing private customer screens (/app, /tools, /settings).
 */
export function AppLockGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { lang } = usePreferences();
  const c = AUTH_COPY[lang];
  const [state, setState] = useState<GateState>("checking");
  const [mobile, setMobile] = useState("");
  const [holderName, setHolderName] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);
  const busy = useRef(false);
  const attempts = usePinAttempts();

  const goToLogin = useCallback(
    (mode?: "reset") => {
      const next = `${pathname}${window.location.search}`;
      const modeQuery = mode ? `mode=${mode}&` : "";
      router.replace(`/login?${modeQuery}next=${encodeURIComponent(next)}`);
    },
    [pathname, router]
  );

  useEffect(() => {
    const check = () => {
      const auth = readStoredAuth();
      if (!auth) {
        setState("checking");
        goToLogin();
        return;
      }
      setMobile(auth.mobile);
      setHolderName(auth.fullName ?? null);
      setState(isSessionUnlocked() ? "unlocked" : "locked");
    };
    check();
    // Demo reset / log out from another screen clears the login.
    window.addEventListener("lhui:reset", check);
    window.addEventListener("lhui:auth-changed", check);
    return () => {
      window.removeEventListener("lhui:reset", check);
      window.removeEventListener("lhui:auth-changed", check);
    };
  }, [goToLogin]);

  const handlePinChange = async (next: string) => {
    setPin(next);
    if (next.length < MPIN_LENGTH || busy.current || attempts.coolingDown) return;
    busy.current = true;
    try {
      if (await verifyMpin(next)) {
        attempts.reset();
        unlockSession();
        setPin("");
        setError(null);
        setState("unlocked");
        return;
      }
      const left = attempts.fail();
      setError(left > 0 ? c.wrongPin.replace("{left}", String(left)) : null);
      setShaking(true);
      setTimeout(() => {
        setShaking(false);
        setPin("");
      }, 440);
    } finally {
      busy.current = false;
    }
  };

  if (state === "unlocked") return <>{children}</>;

  if (state === "checking") {
    return (
      <div className="mx-auto flex min-h-screen max-w-[390px] items-center justify-center bg-[#F4F6F9] text-sm text-slate-500">
        Loading Lhui...
      </div>
    );
  }

  return (
    <main
      role="dialog"
      aria-modal="true"
      aria-label={c.enterTitle}
      className="fixed inset-0 z-[60] overflow-y-auto bg-gradient-to-b from-[#eaf1f9] to-[#f8fafc]"
    >
      <div className="mx-auto flex min-h-full w-full max-w-[390px] flex-col items-center px-6 pb-8 pt-12">
        <LhuiLogoMark size={56} />
        <p className="mt-4 text-[13px] font-medium text-[#63738c]">
          {holderName ? `${c.welcomeBack}, ${holderName}` : c.welcomeBack}
        </p>
        <h1 className="mt-0.5 text-[22px] font-bold tracking-tight text-[#0f1729]">
          {c.enterTitle}
        </h1>
        <p className="mt-1 text-[12px] font-semibold text-[#0b3d75] tabular-nums">
          {maskMobile(mobile)}
        </p>

        <div className="mt-8">
          <MpinPad
            value={pin}
            onChange={(v) => void handlePinChange(v)}
            shaking={shaking}
            disabled={attempts.coolingDown}
            deleteLabel={c.deleteKey}
          />
        </div>

        <p role="alert" className="mt-4 min-h-[18px] text-center text-[13px] font-medium text-[#D70015]">
          {attempts.coolingDown
            ? c.cooldown.replace("{sec}", String(attempts.secondsLeft))
            : error}
        </p>

        <div className="mt-2 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => {
              attempts.reset();
              goToLogin("reset");
            }}
            className="text-[13px] font-semibold text-[#0b3d75] hover:underline"
          >
            {c.forgot}
          </button>
          <button
            type="button"
            onClick={() => {
              clearStoredAuth();
              attempts.reset();
              goToLogin();
            }}
            className="text-[12px] font-medium text-[#63738c] hover:underline"
          >
            {c.notYou}
          </button>
        </div>

        <LegalLinks className="mt-auto pt-8" />
      </div>
    </main>
  );
}
