"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BellRing, QrCode, X } from "lucide-react";
import { apiUrl } from "@/lib/basePath";
import { usePreferences } from "@/lib/preferences";
import { getBranchById } from "@/lib/branches";
import type { CardState } from "@/lib/demoData";

interface QueueAlertPayload {
  queueNumber: string;
  counterLabel: string;
  timestamp: string;
}

const DISMISSED_KEY = "lhui.queueAlertDismissedAt";
const CHANNEL_NAME = "lhui-queue-call";

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.3);
    });
  } catch {
    // Ignore autoplay restrictions
  }
}

export function triggerDemoQueueAlert(
  queueNumber = "Q-014",
  counterLabel = "Counter 2"
) {
  const payload: QueueAlertPayload = {
    queueNumber,
    counterLabel,
    timestamp: new Date().toISOString(),
  };
  try {
    localStorage.setItem("lhui_queue_call_event", JSON.stringify(payload));
  } catch {
    // Ignore
  }
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel(CHANNEL_NAME);
      bc.postMessage(payload);
      bc.close();
    }
  } catch {
    // Ignore
  }
  window.dispatchEvent(new CustomEvent("lhui:queue-called", { detail: payload }));
}

export function QueueCallNotifier() {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, selectedBranchId } = usePreferences();
  const [alert, setAlert] = useState<QueueAlertPayload | null>(null);
  const lastSeenRef = useRef<string>("");

  const isSuppressedRoute =
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/signup" ||
    (pathname.startsWith("/branch") && !pathname.startsWith("/branches"));

  const showAlert = useCallback(
    (payload: QueueAlertPayload) => {
      if (isSuppressedRoute) return;
      try {
        const dismissed = sessionStorage.getItem(DISMISSED_KEY);
        if (dismissed && dismissed === payload.timestamp) return;
      } catch {
        // Ignore
      }
      if (lastSeenRef.current === payload.timestamp) return;
      lastSeenRef.current = payload.timestamp;
      setAlert(payload);
      playChime();
      try {
        navigator.vibrate?.([180, 90, 180]);
      } catch {
        // Ignore
      }
      try {
        if (
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        ) {
          new Notification(`Ikaw na! Queue #${payload.queueNumber}`, {
            body: `Proceed to ${payload.counterLabel} with your Branch Pass.`,
          });
        }
      } catch {
        // Ignore
      }
    },
    [isSuppressedRoute]
  );

  // Listen for instant same-device / cross-tab notifications
  useEffect(() => {
    if (isSuppressedRoute) return;

    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<QueueAlertPayload>).detail;
      if (detail?.queueNumber) showAlert(detail);
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === "lhui_queue_call_event" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as QueueAlertPayload;
          if (parsed?.queueNumber) showAlert(parsed);
        } catch {
          // Ignore
        }
      }
    };

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        bc = new BroadcastChannel(CHANNEL_NAME);
        bc.onmessage = (ev: MessageEvent<QueueAlertPayload>) => {
          if (ev.data?.queueNumber) showAlert(ev.data);
        };
      }
    } catch {
      // Ignore
    }

    window.addEventListener("lhui:queue-called", onCustom);
    window.addEventListener("storage", onStorage);

    return () => {
      window.removeEventListener("lhui:queue-called", onCustom);
      window.removeEventListener("storage", onStorage);
      bc?.close();
    };
  }, [isSuppressedRoute, showAlert]);

  // Poll /api/card/24K-8841 every 4s for cross-device live queue call-ups
  useEffect(() => {
    if (isSuppressedRoute) return;
    let active = true;

    const checkQueue = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await fetch(apiUrl("/api/card/24K-8841"), {
          cache: "no-store",
        });
        if (!res.ok || !active) return;
        const json = (await res.json()) as { card?: CardState };
        if (json.card?.queueStatus === "serving") {
          showAlert({
            queueNumber: json.card.queueNumber || "Q-014",
            counterLabel: json.card.counterLabel || "Counter 2",
            timestamp: json.card.lastSyncedAt || "serving",
          });
        }
      } catch {
        // Offline or unreachable — ignore quietly
      }
    };

    void checkQueue();
    const timer = window.setInterval(checkQueue, 4000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isSuppressedRoute, showAlert]);

  if (!alert || isSuppressedRoute) return null;

  const branch = getBranchById(selectedBranchId);
  const title =
    lang === "en"
      ? `It's your turn! Queue #${alert.queueNumber}`
      : `Ikaw na! Queue #${alert.queueNumber}`;
  const subtitle =
    lang === "ceb"
      ? `Adto na sa ${alert.counterLabel} • ${branch.name}`
      : lang === "en"
        ? `Please proceed to ${alert.counterLabel} • ${branch.name}`
        : `Pumunta na sa ${alert.counterLabel} • ${branch.name}`;

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISSED_KEY, alert.timestamp);
    } catch {
      // Ignore
    }
    setAlert(null);
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="pointer-events-none fixed inset-x-0 top-3 z-50 px-3"
    >
      <div className="animate-fade-up pointer-events-auto mx-auto w-full max-w-[374px] rounded-2xl border border-emerald-300 bg-[#073866] p-3.5 text-white shadow-2xl">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400 text-[#073866]">
            <BellRing className="h-5 w-5 animate-bounce" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-bold leading-snug">{title}</p>
              <button
                type="button"
                onClick={dismiss}
                aria-label="Dismiss notification"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-blue-200 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-0.5 text-xs text-blue-100">{subtitle}</p>
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  dismiss();
                  router.push("/app?view=pass");
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-emerald-400 px-3 text-xs font-bold text-[#073866] hover:bg-emerald-300"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Open Branch Pass</span>
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="inline-flex min-h-[34px] items-center rounded-xl bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20"
              >
                {lang === "en" ? "Got it" : "Sige"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
