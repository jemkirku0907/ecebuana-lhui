"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, RefreshCw } from "lucide-react";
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
    maskedNumber: `••••  ••••  ${cardId.slice(-4)}`,
    points:
      Number.isFinite(chipPoints) && chipPoints > 0
        ? chipPoints
        : INITIAL_CARD_STATE.points,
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
        setCard(JSON.parse(raw) as CardState);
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
      const res = await fetch(
        apiUrl(`/api/card/${encodeURIComponent(cardId)}`),
        { cache: "no-store" }
      );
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
      if (navigator.onLine) syncCardFromServer();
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
  const handleApplyToRedemption = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(card));
    } catch {
      // Ignore storage errors
    }
    router.push(
      `/app?view=truecost&card=${encodeURIComponent(card.cardId)}&pts=${card.points}&apply24k=1`
    );
  };

  /* SCREEN 03 — 24K NFC Card Tap & Offline PIN Gate */
  if (!unlocked) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col items-center bg-[#F2F2F7] px-6 pb-10 pt-5">
        {/* Top Nav + NTAG213 Offline Pill */}
        <div className="mb-4 flex w-full items-center justify-between">
          <Link
            href="/app"
            className="inline-flex items-center gap-0.5 text-[15px] font-medium text-[#0B63B2] active:opacity-60"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Back</span>
          </Link>
          <span className="text-[11px] font-medium text-[#8E8E93]">
            {card.cardId}
          </span>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E5EA] bg-white px-4 py-1.5 text-[12px] font-medium text-[#1C1C1E]">
          <span
            className={`h-2 w-2 rounded-full ${
              isOffline ? "bg-[#C97000]" : "bg-[#0B63B2]"
            }`}
          />
          <span>
            {isOffline
              ? "Offline Mode • Last Synced"
              : "NTAG213 Detected • Offline Ready"}
          </span>
        </div>

        {/* Masked eCebuana 24K Card (Figma 1:125) */}
        <section
          aria-label="Masked eCebuana 24K Card"
          className="ecebuana-hero-card mt-5 flex h-[190px] w-full flex-col justify-between rounded-[24px] px-6 py-[22px] text-white"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-[22px] w-[22px] rounded-[6px] bg-[#F5B700]" />
              <span className="text-[16px] font-bold tracking-[-0.3px] text-white">
                eCebuana 24K
              </span>
            </div>
            <span className="text-[11px] font-semibold tracking-[0.8px] text-[#C5E1FA]">
              LOCKED
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="h-[28px] w-[38px] rounded-[6px] bg-[#F5B700]/95" />
            <span className="text-[18px] font-semibold tracking-[2.5px] text-white tabular-nums">
              ••••  ••••  {card.cardId.slice(-4)}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[12px] text-[#C5E1FA]">
              Enter PIN to view points &amp; queue ticket
            </span>
            <span className="text-[11px] font-bold text-[#F5B700]">
              NFC PASS
            </span>
          </div>
        </section>

        {/* PIN Header & Dots */}
        <div className="mt-6 text-center">
          <h1 className="text-[18px] font-semibold tracking-[-0.3px] text-[#1C1C1E]">
            Enter 4-Digit MPIN
          </h1>
          <p className="mt-1 text-[12px] text-[#8E8E93]">
            Verified locally on device • Demo PIN:{" "}
            <span className="font-semibold text-[#636366] tabular-nums">1234</span>
          </p>
        </div>

        <div
          className={`mt-5 flex items-center gap-5 ${
            shaking ? "animate-pin-shake" : ""
          }`}
          aria-label="MPIN progress"
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <span
                key={idx}
                className={`h-[14px] w-[14px] rounded-full border-[1.5px] transition-all ${
                  filled
                    ? "scale-105 border-[#0B63B2] bg-[#0B63B2]"
                    : "border-[#8E8E93] bg-transparent"
                }`}
              />
            );
          })}
        </div>

        {attempts > 0 && !lockedOut && (
          <p className="mt-3 text-[12px] font-medium text-[#D70015]">
            Incorrect PIN. {3 - attempts} attempt{3 - attempts === 1 ? "" : "s"} left.
          </p>
        )}

        {lockedOut ? (
          <div className="mt-6 w-full rounded-[20px] bg-[#FFF1F0] p-5 text-center">
            <p className="text-[14px] font-semibold text-[#D70015]">
              Temporarily Locked (3 attempts)
            </p>
            <p className="mt-1 text-[12px] text-[#636366]">
              Reset the local lock to continue your demo.
            </p>
            <button
              type="button"
              onClick={handleResetLock}
              className="mt-3.5 w-full rounded-[14px] bg-[#0B63B2] py-3 text-[14px] font-semibold text-white active:opacity-85"
            >
              Reset PIN Lock (Demo)
            </button>
          </div>
        ) : (
          /* Circular White Apple Keypad (Figma 1:145) */
          <div className="mt-6 grid grid-cols-3 gap-x-[22px] gap-y-[14px]">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                className="flex h-[66px] w-[66px] items-center justify-center rounded-full border border-[#E5E5EA] bg-white text-[26px] font-medium text-[#1C1C1E] transition active:bg-[#E5E5EA] tabular-nums"
              >
                {digit}
              </button>
            ))}
            <div className="h-[66px] w-[66px]" />
            <button
              type="button"
              onClick={() => handleDigit("0")}
              className="flex h-[66px] w-[66px] items-center justify-center rounded-full border border-[#E5E5EA] bg-white text-[26px] font-medium text-[#1C1C1E] transition active:bg-[#E5E5EA] tabular-nums"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="flex h-[66px] w-[66px] items-center justify-center rounded-full text-[14px] font-medium text-[#636366] active:opacity-60"
            >
              Delete
            </button>
          </div>
        )}
      </main>
    );
  }

  /* SCREEN 04 — Unlocked 24K NFC + Live Queue */
  return (
    <main className="mx-auto min-h-screen w-full max-w-[390px] bg-[#F2F2F7] px-5 pb-12 pt-5">
      {/* Nav Header (Figma 1:180) */}
      <header className="mb-4 flex items-center justify-between">
        <div>
          <Link
            href="/"
            className="mb-0.5 inline-flex items-center gap-0.5 text-[13px] font-medium text-[#0B63B2]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>eCebuana</span>
          </Link>
          <h1 className="text-[26px] font-bold leading-tight tracking-[-0.6px] text-[#1C1C1E]">
            24K Rewards
          </h1>
        </div>
        <button
          type="button"
          onClick={syncCardFromServer}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5E9] px-3 py-1.5 text-[11px] font-semibold text-[#1D8A4E] active:opacity-80"
        >
          <span>{isOffline ? "Offline Mode" : "Offline Ready"}</span>
          <RefreshCw className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`} />
        </button>
      </header>

      <div className="space-y-[15px]">
        {/* Unlocked 24K Card (Figma 1:185) */}
        <section className="ecebuana-hero-card flex h-[196px] flex-col justify-between rounded-[24px] px-[22px] py-5 text-white">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-[#C5E1FA]">
              {card.holderName} • {card.cardId}
            </p>
            <span className="rounded-full bg-[#F5B700] px-2.5 py-1 text-[11px] font-bold text-[#1C1C1E]">
              GOOD PAYER
            </span>
          </div>

          <div>
            <p className="text-[12px] text-[#C5E1FA]">Available Points (Demo)</p>
            <p className="text-[38px] font-bold leading-tight tracking-[-1px] text-white tabular-nums">
              {card.points.toLocaleString("en-PH")} pts
            </p>
            <p className="text-[13px] font-semibold text-[#F5B700] tabular-nums">
              Worth {formatPesoExact(discountPeso)} off your pawn interest or fees
            </p>
          </div>

          <p className="text-[11px] text-[#C5E1FA]">
            Cached on device &amp; NTAG213 • Live sync enabled
          </p>
        </section>

        {/* Live Branch Queue Card (Figma 1:195) */}
        <section className="rounded-[20px] bg-white px-[18px] py-[14px]">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold tracking-[0.5px] text-[#8E8E93]">
              LIVE BRANCH QUEUE (DEMO)
            </p>
            {card.queueStatus === "serving" ? (
              <span className="rounded-full bg-[#E8F5E9] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D8A4E]">
                Now Serving — {card.counterLabel ?? "Counter 2"}
              </span>
            ) : (
              <span className="rounded-full bg-[#EDF5FC] px-2.5 py-0.5 text-[11px] font-semibold text-[#0B63B2]">
                Est. {card.estimatedWaitMins} min wait
              </span>
            )}
          </div>
          <p className="mt-1.5 text-[20px] font-bold tracking-[-0.4px] text-[#1C1C1E] tabular-nums">
            Queue #{card.queueNumber} • {card.slotTime} Slot
          </p>
          <p className="mt-1 text-[12px] text-[#636366]">
            Cebuana Lhuillier — {card.branchName} • Pass LHUI-7K4M
          </p>
        </section>

        {/* Primary CTA (Figma 1:202) */}
        <button
          type="button"
          onClick={handleApplyToRedemption}
          className="w-full rounded-[16px] bg-[#0B63B2] px-5 py-4 text-center text-[15px] font-semibold text-white transition active:scale-[0.99] active:opacity-90 tabular-nums"
        >
          Gamitin sa Tubos (−{formatPesoExact(discountPeso)})
        </button>

        {/* Recent Activity List (Figma 1:204) */}
        <section className="rounded-[20px] bg-white px-[18px] py-1.5">
          <ul className="divide-y divide-[#E5E5EA]">
            {card.recentActivity.slice(0, 3).map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between py-3"
              >
                <div>
                  <p className="text-[14px] font-medium text-[#1C1C1E]">
                    {item.title}
                  </p>
                  <p className="text-[12px] text-[#8E8E93]">{item.date}</p>
                </div>
                {item.pointsDelta !== 0 ? (
                  <span className="text-[14px] font-semibold text-[#1D8A4E] tabular-nums">
                    +{item.pointsDelta} pts
                  </span>
                ) : (
                  <span className="text-[12px] font-semibold text-[#0B63B2]">
                    Called
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>

        <p className="text-center text-[11px] text-[#8E8E93]">
          Estimate only — pawn ticket ang opisyal na basehan.
        </p>
      </div>
    </main>
  );
}
