"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Delete,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wifi,
  WifiOff,
  Nfc,
} from "lucide-react";
import {
  DEMO_PIN,
  INITIAL_CARD_STATE,
  type CardState,
} from "@/lib/demoData";
import { calculatePointsDiscount, formatPesoExact } from "@/lib/cost";
import { apiUrl } from "@/lib/basePath";

interface NfcCardClientProps {
  cardId: string;
}

const STORAGE_PREFIX = "lhui_nfc_card_";

export function NfcCardClient({ cardId }: NfcCardClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const chipPoints = Number(searchParams.get("p") ?? "");
  const chipQueue = searchParams.get("q");

  const [card, setCard] = useState<CardState>(() => ({
    ...INITIAL_CARD_STATE,
    cardId,
    maskedNumber: `•••• •••• ${cardId.slice(-4)}`,
    points: Number.isFinite(chipPoints) && chipPoints > 0 ? chipPoints : INITIAL_CARD_STATE.points,
    queueNumber: chipQueue || INITIAL_CARD_STATE.queueNumber,
  }));

  const [unlocked, setUnlocked] = useState(false);
  const [pin, setPin] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [lockedOut, setLockedOut] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const storageKey = `${STORAGE_PREFIX}${cardId}`;

  const hydrateFromLocalOrChip = useCallback(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as CardState;
        setCard(saved);
        return;
      }
    } catch {
      // Ignore storage errors
    }
    setCard((prev) => ({
      ...prev,
      points:
        Number.isFinite(chipPoints) && chipPoints > 0 ? chipPoints : prev.points,
      queueNumber: chipQueue || prev.queueNumber,
    }));
  }, [chipPoints, chipQueue, storageKey]);

  const syncCardFromServer = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOffline(true);
      hydrateFromLocalOrChip();
      return;
    }

    setSyncing(true);
    try {
      const res = await fetch(apiUrl(`/api/card/${encodeURIComponent(cardId)}`), {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Offline");
      const json = (await res.json()) as { card?: CardState };
      if (json.card) {
        setCard(json.card);
        setIsOffline(false);
        try {
          localStorage.setItem(storageKey, JSON.stringify(json.card));
        } catch {
          // Ignore quota errors
        }
      }
    } catch {
      setIsOffline(true);
      hydrateFromLocalOrChip();
    } finally {
      setSyncing(false);
    }
  }, [cardId, hydrateFromLocalOrChip, storageKey]);

  useEffect(() => {
    syncCardFromServer();

    const onOnline = () => {
      setIsOffline(false);
      syncCardFromServer();
    };
    const onOffline = () => {
      setIsOffline(true);
      hydrateFromLocalOrChip();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const interval = setInterval(() => {
      if (navigator.onLine) {
        syncCardFromServer();
      }
    }, 4500);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      clearInterval(interval);
    };
  }, [hydrateFromLocalOrChip, syncCardFromServer]);

  const handleDigit = (digit: string) => {
    if (lockedOut || pin.length >= 4) return;
    const nextPin = pin + digit;
    setPin(nextPin);

    if (nextPin.length === 4) {
      if (nextPin === DEMO_PIN) {
        setUnlocked(true);
        setAttempts(0);
        setPin("");
      } else {
        const nextAttempts = attempts + 1;
        setAttempts(nextAttempts);
        setShaking(true);
        setTimeout(() => {
          setShaking(false);
          setPin("");
          if (nextAttempts >= 3) {
            setLockedOut(true);
          }
        }, 440);
      }
    }
  };

  const handleDelete = () => {
    if (lockedOut || pin.length === 0) return;
    setPin((prev) => prev.slice(0, -1));
  };

  const handleResetLock = () => {
    setLockedOut(false);
    setAttempts(0);
    setPin("");
  };

  const discountPeso = calculatePointsDiscount(card.points);
  const formattedLastSync = (() => {
    try {
      return new Date(card.lastSyncedAt).toLocaleTimeString("en-PH", {
        hour: "numeric",
        minute: "2-digit",
      });
    } catch {
      return "Just now";
    }
  })();

  const handleApplyToRedemption = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(card));
    } catch {
      // Ignore storage errors
    }
    router.push(
      `/?card=${encodeURIComponent(card.cardId)}&pts=${card.points}&apply24k=1`
    );
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-[390px] bg-[#F2F2F7] px-4 pb-10 pt-4">
      {/* Top iOS Navigation Bar */}
      <header className="mb-4 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1 rounded-full py-1 pr-2 text-sm font-medium text-[#0052CC] active:opacity-60"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Lhui</span>
        </Link>

        <div className="flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-[#636366] shadow-xs ring-1 ring-[#E5E5EA]">
          {isOffline ? (
            <>
              <WifiOff className="h-3.5 w-3.5 text-[#C97000]" />
              <span>Offline Mode • Last Synced {formattedLastSync}</span>
            </>
          ) : (
            <>
              <Wifi className="h-3.5 w-3.5 text-[#1D8A4E]" />
              <span>Live Sync • {formattedLastSync}</span>
            </>
          )}
        </div>
      </header>

      {/* Apple Wallet-style eCebuana 24K NFC Card */}
      <section
        aria-label="eCebuana 24K NFC Card"
        className="wallet-card-24k relative overflow-hidden rounded-[22px] p-5 text-white"
      >
        <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#F5B700]/15 blur-2xl" />
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F5B700]">
              eCebuana 24K
            </p>
            <h1 className="mt-0.5 text-lg font-semibold tracking-tight text-white">
              Good-Payer NFC Card
            </h1>
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/90">
            <Nfc className="h-3.5 w-3.5 text-[#F5B700]" />
            <span>NTAG213</span>
          </div>
        </div>

        <div className="mt-7 flex items-end justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-white/60">
              {unlocked ? "Cardholder" : "Privacy Protected"}
            </p>
            <p className="mt-0.5 text-base font-medium tracking-tight text-white">
              {unlocked ? card.holderName : "Hidden until PIN unlock"}
            </p>
            <p className="mt-1 font-mono text-xs tracking-[0.18em] text-white/80 tabular-nums">
              {card.maskedNumber}
            </p>
          </div>

          <div className="text-right">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F5B700]/20 px-2.5 py-1 text-[11px] font-semibold text-[#F5B700]">
              {unlocked ? "24K Active" : "PIN Locked"}
            </span>
          </div>
        </div>
      </section>

      {!unlocked ? (
        /* Privacy-First Local 4-Digit PIN Gate */
        <section className="ios-card mt-5 px-5 py-6">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#00338D]/10 text-[#00338D]">
              <Lock className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-base font-semibold text-[#1C1C1E]">
              Enter 4-Digit Card PIN
            </h2>
            <p className="mt-1 text-xs text-[#636366]">
              Runs 100% locally on your device. Demo PIN: <span className="font-semibold text-[#1C1C1E] tabular-nums">1234</span>
            </p>

            {/* PIN Dots */}
            <div
              className={`mt-5 flex items-center gap-4 ${shaking ? "animate-pin-shake" : ""}`}
              aria-label="PIN entry progress"
            >
              {[0, 1, 2, 3].map((idx) => {
                const filled = idx < pin.length;
                return (
                  <span
                    key={idx}
                    className={`h-3.5 w-3.5 rounded-full border transition-all ${
                      filled
                        ? "border-[#00338D] bg-[#00338D] scale-105"
                        : "border-[#8E8E93] bg-transparent"
                    }`}
                  />
                );
              })}
            </div>

            {attempts > 0 && !lockedOut && (
              <p className="mt-3 text-xs font-medium text-[#D70015]">
                Incorrect PIN. {3 - attempts} attempt{3 - attempts === 1 ? "" : "s"} left.
              </p>
            )}

            {lockedOut ? (
              <div className="mt-5 w-full rounded-2xl bg-[#FF3B30]/10 p-4 text-center">
                <p className="text-sm font-semibold text-[#D70015]">
                  Temporarily Locked (3 failed attempts)
                </p>
                <p className="mt-1 text-xs text-[#636366]">
                  For stage demo testing, you can reset the local PIN lock below.
                </p>
                <button
                  type="button"
                  onClick={handleResetLock}
                  className="mt-3 inline-flex w-full items-center justify-center rounded-xl bg-[#00338D] px-4 py-2.5 text-sm font-semibold text-white active:opacity-80"
                >
                  Reset PIN Lock (Demo)
                </button>
              </div>
            ) : (
              /* Circular Apple Passcode Keypad */
              <div className="mt-6 grid w-full max-w-[260px] grid-cols-3 gap-x-5 gap-y-3.5">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => handleDigit(digit)}
                    className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F2F2F7] text-2xl font-normal text-[#1C1C1E] transition-colors active:bg-[#E5E5EA] tabular-nums"
                  >
                    {digit}
                  </button>
                ))}
                <div />
                <button
                  type="button"
                  onClick={() => handleDigit("0")}
                  className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F2F2F7] text-2xl font-normal text-[#1C1C1E] transition-colors active:bg-[#E5E5EA] tabular-nums"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  aria-label="Delete digit"
                  className="mx-auto flex h-16 w-16 items-center justify-center rounded-full text-[#636366] active:bg-[#F2F2F7]"
                >
                  <Delete className="h-5 w-5" />
                </button>
              </div>
            )}
          </div>
        </section>
      ) : (
        /* Unlocked 24K Rewards + Live Queue Card */
        <div className="mt-4 space-y-4">
          {/* Good-Payer Points Card */}
          <section className="ios-card p-5">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-[#F5B700]" />
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#636366]">
                    Good-Payer Points (Demo)
                  </p>
                </div>
                <p className="mt-1.5 text-3xl font-bold tracking-tight text-[#1C1C1E] tabular-nums">
                  {card.points.toLocaleString("en-PH")}{" "}
                  <span className="text-base font-medium text-[#636366]">pts</span>
                </p>
                <p className="mt-1 text-sm font-medium text-[#1D8A4E] tabular-nums">
                  = {formatPesoExact(discountPeso)} off pawn interest/fees (Demo)
                </p>
              </div>
              <button
                type="button"
                onClick={syncCardFromServer}
                aria-label="Sync card points"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F2F2F7] text-[#0052CC] active:bg-[#E5E5EA]"
              >
                <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
              </button>
            </div>

            <button
              type="button"
              onClick={handleApplyToRedemption}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#00338D] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition active:scale-[0.99] active:opacity-90 tabular-nums"
            >
              <span>Gamitin sa Tubos (−{formatPesoExact(discountPeso)})</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <p className="mt-2.5 text-center text-[11px] text-[#8E8E93]">
              Estimate only — pawn ticket ang opisyal na basehan.
            </p>
          </section>

          {/* Live Branch Queue Status */}
          <section className="ios-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#636366]">
                Live Branch Queue Status
              </p>
              {card.queueStatus === "serving" ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1D8A4E]/12 px-2.5 py-1 text-xs font-semibold text-[#1D8A4E]">
                  <span className="h-2 w-2 rounded-full bg-[#34C759]" />
                  Now Serving — {card.counterLabel ?? "Counter 2"}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0052CC]/10 px-2.5 py-1 text-xs font-semibold text-[#0052CC]">
                  <Clock className="h-3.5 w-3.5" />
                  Est. {card.estimatedWaitMins} min wait
                </span>
              )}
            </div>

            <div className="mt-3 flex items-baseline justify-between border-t border-[#E5E5EA] pt-3">
              <div>
                <p className="text-xl font-bold text-[#1C1C1E] tabular-nums">
                  Queue #{card.queueNumber}
                </p>
                <p className="mt-0.5 text-xs text-[#636366]">
                  {card.branchName} • {card.slotTime}
                </p>
              </div>
              {card.queueStatus === "serving" && (
                <CheckCircle2 className="h-6 w-6 text-[#1D8A4E]" />
              )}
            </div>
          </section>

          {/* Recent Activity (iOS Grouped List) */}
          <section className="ios-card overflow-hidden">
            <div className="border-b border-[#E5E5EA] px-5 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#636366]">
                Recent Activity (Demo)
              </p>
            </div>
            <ul className="divide-y divide-[#E5E5EA]">
              {card.recentActivity.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between px-5 py-3.5"
                >
                  <div>
                    <p className="text-sm font-medium text-[#1C1C1E]">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#8E8E93]">{item.date}</p>
                  </div>
                  {item.pointsDelta !== 0 ? (
                    <span className="text-sm font-semibold text-[#1D8A4E] tabular-nums">
                      +{item.pointsDelta} pts
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-[#0052CC]">
                      Queue
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-[#8E8E93]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>PIN verified locally • Offline-safe PWA cache active</span>
          </div>
        </div>
      )}
    </main>
  );
}
