"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { apiUrl } from "@/lib/basePath";

// Cloudflare's published always-passes test site key for dev/demo
const DEFAULT_TEST_SITE_KEY = "1x00000000000000000000AA";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: "light" | "dark" | "auto";
          callback: (token: string) => void;
          "error-callback"?: () => void;
          "expired-callback"?: () => void;
        }
      ) => string;
      remove?: (widgetId: string) => void;
    };
  }
}

interface TurnstileGateProps {
  onVerified: () => void;
  label?: string;
}

export function TurnstileGate({
  onVerified,
  label = "Human verification (Cloudflare Turnstile)",
}: TurnstileGateProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [status, setStatus] = useState<
    "loading" | "ready" | "verifying" | "verified" | "error"
  >("loading");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const siteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || DEFAULT_TEST_SITE_KEY;

  const submitToken = async (token: string) => {
    setStatus("verifying");
    setErrorMsg(null);
    try {
      const res = await fetch(apiUrl("/api/verify-turnstile"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(json.error || "Verification failed");
      }
      setStatus("verified");
      onVerified();
    } catch (err) {
      setStatus("error");
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Hindi ma-verify ngayon. Subukan ulit."
      );
    }
  };

  useEffect(() => {
    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current) return;
      setStatus("ready");
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: "light",
        callback: (token: string) => {
          void submitToken(token);
        },
        "error-callback": () => {
          setStatus("error");
          setErrorMsg("May problema sa verification widget. Subukan ulit.");
        },
        "expired-callback": () => {
          setStatus("ready");
        },
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src*="challenges.cloudflare.com/turnstile"]'
      );
      if (existingScript) {
        existingScript.addEventListener("load", renderWidget);
      } else {
        const script = document.createElement("script");
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.onload = renderWidget;
        script.onerror = () => {
          if (!cancelled) {
            setStatus("error");
            setErrorMsg(
              "Hindi ma-load ang Cloudflare Turnstile. I-check ang connection."
            );
          }
        };
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile?.remove) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteKey]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
        {status === "verified" ? (
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
        ) : (
          <ShieldCheck className="h-4 w-4 text-[#0B5ED7]" />
        )}
        <span>{status === "verified" ? "Verified" : label}</span>
      </div>

      <div ref={containerRef} className="mt-2.5 min-h-[65px]" />

      {status === "verifying" && (
        <p className="mt-1.5 text-[11px] font-medium text-[#0B5ED7]">
          Verifying...
        </p>
      )}
      {errorMsg && (
        <p className="mt-1.5 text-[11px] font-medium text-red-600">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
