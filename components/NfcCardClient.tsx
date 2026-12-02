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
import { readAccountProfile } from "@/lib/auth";

interface NfcCardClientProps {
  cardId: string;
}

const STORAGE_PREFIX = "lhui_nfc_card_";

function Physical24kCard({
  cardNumber,
  holderName,
  locked,
}: {
  cardNumber: string;
  holderName: string;
  locked: boolean;
}) {
  return (
    <section
      aria-label={locked ? "Locked 24K Card" : "Unlocked 24K Card"}
      className="relative aspect-[1.586/1] w-full overflow-hidden rounded-[18px] bg-gradient-to-br from-[#06345C] via-[#042442] to-[#02172B] px-5 py-4 text-white shadow-[0_18px_36px_-10px_rgba(2,23,43,0.55)] ring-1 ring-white/10 select-none"
    >
      {/* Subtle metallic sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_28%,rgba(252,231,134,0.16),transparent_58%)]"
      />

      {/* Giant Metallic Gold "24k" Serif Emblem */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-1 top-2 font-serif text-[104px] font-bold leading-[0.86] tracking-[-0.04em] bg-gradient-to-b from-[#FFF1A8] via-[#E5B84B] to-[#AD7A18] bg-clip-text text-transparent drop-shadow-[0_3px_6px_rgba(0,0,0,0.4)]"
      >
        24k
      </span>

      <div className="relative z-10 flex h-full flex-col justify-between">
        {/* Top-left brand mark */}
        <div className="flex items-start justify-between">
          <div className="leading-none">
            <p className="font-serif text-[15px] font-bold tracking-[0.06em] text-white">
              eLHUI
            </p>
            <p className="mt-0.5 text-[8px] font-bold tracking-[0.18em] text-[#E53E3E]">
              PAWN TO IPON
            </p>
          </div>
          {locked && (
            <span className="rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-semibold text-amber-200 backdrop-blur-xs">
              Locked
            </span>
          )}
        </div>

        {/* Realistic Silver EMV Chip */}
        <div className="my-auto flex items-center pt-1">
          <svg
            width="42"
            height="32"
            viewBox="0 0 42 32"
            fill="none"
            aria-hidden="true"
            className="drop-shadow-xs"
          >
            <defs>
              <linearGradient id="emvSilver" x1="0" y1="0" x2="42" y2="32">
                <stop offset="0%" stopColor="#F1F5F9" />
                <stop offset="50%" stopColor="#CBD5E1" />
                <stop offset="100%" stopColor="#94A3B8" />
              </linearGradient>
            </defs>
            <rect
              x="0.5"
              y="0.5"
              width="41"
              height="31"
              rx="6"
              fill="url(#emvSilver)"
              stroke="#64748B"
              strokeWidth="1"
            />
            <path
              d="M14 1v30M28 1v30M1 11h13M28 11h13M1 21h13M28 21h13M14 16h14"
              stroke="#64748B"
              strokeWidth="1"
            />
          </svg>
        </div>

        {/* Embossed Card Number + Valid Thru + NFC Corner Mark */}
        <div>
          <p className="font-mono text-[15px] font-bold tracking-[0.1em] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] tabular-nums">
            {cardNumber}
          </p>

          <div className="mt-2 flex items-end justify-between">
            <p className="truncate pr-2 text-[10px] font-medium uppercase tracking-wider text-slate-300">
              {holderName}
            </p>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 leading-none">
                <span className="text-[7px] font-semibold uppercase leading-[1.1] text-slate-300">
                  VALID
                  <br />
                  THRU
                </span>
                <span className="font-mono text-[12px] font-bold text-white tabular-nums">
                  09/30
                </span>
              </div>

              {/* Tricolor eLhui NFC corner badge */}
              <div className="flex h-[24px] items-center overflow-hidden rounded-[5px] border border-white/70 bg-white/10 text-[9px] font-extrabold italic tracking-tight text-white shadow-xs">
                <span className="flex h-full items-center bg-[#D92D20] px-1.5">
                  24K
                </span>
                <span className="flex h-full items-center bg-[#0B63B2] px-1.5">
                  NFC
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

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
  const [offlineCacheVerified, setOfflineCacheVerified] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [profileName, setProfileName] = useState<string | null>(null);
  const [profileCardNumber, setProfileCardNumber] = useState<string | null>(
    null
  );

  useEffect(() => {
    const profile = readAccountProfile();
    if (profile.fullName) setProfileName(profile.fullName);
    if (profile.cardNumber) setProfileCardNumber(profile.cardNumber);
  }, []);

  const storageKey = `${STORAGE_PREFIX}${cardId}`;

  // Verify actual Service Worker + local data availability before claiming offline support
  useEffect(() => {
    let active = true;
    const verifyOfflineSupport = async () => {
      try {
        const hasSw =
          typeof navigator !== "undefined" &&
          "serviceWorker" in navigator &&
          Boolean(navigator.serviceWorker.controller);
        const hasLocal = Boolean(localStorage.getItem(storageKey));
        if (active) setOfflineCacheVerified(hasSw && hasLocal);
      } catch {
        if (active) setOfflineCacheVerified(false);
      }
    };
    void verifyOfflineSupport();
    return () => {
      active = false;
    };
  }, [storageKey, card.lastSyncedAt]);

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
    void syncCardFromServer();

    const onOnline = () => {
      setIsOffline(false);
      void syncCardFromServer();
    };
    const onOffline = () => {
      setIsOffline(true);
      hydrateFromLocalOrChip();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const interval = setInterval(() => {
      if (navigator.onLine) void syncCardFromServer();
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

  const statusText = isOffline
    ? offlineCacheVerified
      ? "Walang internet. Maitatala pa rin ang bayad mo at mag-sync mamaya."
      : "Walang internet ngayon. Ipinapakita ang huling naka-save na detalye."
    : "Nakilala ang card mo.";

  /* LOCKED PIN GATE */
  if (!unlocked) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col items-center bg-[#F2F2F7] px-6 pb-24 pt-5">
        <div className="mb-4 flex w-full items-center justify-between">
          <Link
            href="/app"
            className="inline-flex min-h-[44px] items-center gap-0.5 text-[15px] font-medium text-[#0B63B2] active:opacity-60"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Bumalik</span>
          </Link>
          <span className="text-[12px] font-medium text-[#636366]">
            Demo Card
          </span>
        </div>

        {/* Plain human status banner (no technical jargon) */}
        <div className="w-full rounded-2xl border border-[#E5E5EA] bg-white px-4 py-2.5 text-center text-[13px] font-medium text-[#1C1C1E]">
          {statusText}
        </div>

        {/* Physical 24K NFC Card (Locked) */}
        <div className="mt-4 w-full">
          <Physical24kCard
            cardNumber={`629115 •••••••• ${(profileCardNumber?.replace(/\D/g, "").slice(-4) || card.cardId.slice(-4))}`}
            holderName="Ilagay ang PIN para makita ang points"
            locked={true}
          />
        </div>

        {/* PIN Header & Dots */}
        <div className="mt-6 text-center">
          <h1 className="text-[18px] font-semibold text-[#1C1C1E]">
            Ilagay ang 4-Digit PIN
          </h1>
          <p className="mt-1 text-[13px] text-[#636366]">
            Demo PIN:{" "}
            <span className="font-semibold text-[#1C1C1E] tabular-nums">1234</span>
          </p>
        </div>

        <div
          className={`mt-5 flex items-center gap-5 ${
            shaking ? "animate-pin-shake" : ""
          }`}
          aria-label="PIN progress"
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
          <p className="mt-3 text-[13px] font-medium text-[#D70015]">
            Maling PIN. May {3 - attempts} subok ka pa.
          </p>
        )}

        {lockedOut ? (
          <div className="mt-6 w-full rounded-[20px] bg-[#FFF1F0] p-5 text-center">
            <p className="text-[15px] font-semibold text-[#D70015]">
              Pansamantalang naka-lock ang card.
            </p>
            <p className="mt-1 text-[13px] text-[#636366]">
              Pindutin ang reset para subukan ulit ang demo.
            </p>
            <button
              type="button"
              onClick={handleResetLock}
              className="mt-3.5 min-h-[48px] w-full rounded-[14px] bg-[#0B63B2] text-[14px] font-semibold text-white active:opacity-85"
            >
              Reset PIN Lock (Demo)
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-3 gap-x-[22px] gap-y-[14px]">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                className="flex h-[64px] w-[64px] items-center justify-center rounded-full border border-[#E5E5EA] bg-white text-[24px] font-medium text-[#1C1C1E] transition active:bg-[#E5E5EA] tabular-nums"
              >
                {digit}
              </button>
            ))}
            <div className="h-[64px] w-[64px]" />
            <button
              type="button"
              onClick={() => handleDigit("0")}
              className="flex h-[64px] w-[64px] items-center justify-center rounded-full border border-[#E5E5EA] bg-white text-[24px] font-medium text-[#1C1C1E] transition active:bg-[#E5E5EA] tabular-nums"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="flex h-[64px] w-[64px] items-center justify-center rounded-full text-[14px] font-medium text-[#636366] active:opacity-60"
            >
              Burahin
            </button>
          </div>
        )}
      </main>
    );
  }

  /* UNLOCKED 24K REWARDS + LIVE QUEUE */
  return (
    <main className="mx-auto min-h-screen w-full max-w-[390px] bg-[#F2F2F7] px-5 pb-24 pt-5">
      <header className="mb-4 flex items-center justify-between">
        <div>
          <Link
            href="/app"
            className="mb-0.5 inline-flex items-center gap-0.5 text-[14px] font-medium text-[#0B63B2]"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Bumalik</span>
          </Link>
          <h1 className="text-[24px] font-bold leading-tight text-[#1C1C1E]">
            24K Rewards
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void syncCardFromServer()}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#E5E5EA] bg-white px-3.5 text-[12px] font-semibold text-[#1C1C1E] active:opacity-80"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
          <span>I-sync</span>
        </button>
      </header>

      <div className="space-y-4">
        {isOffline && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] font-medium text-amber-900">
            {statusText}
          </div>
        )}

        {/* Physical 24K NFC Card (Unlocked) */}
        <Physical24kCard
          cardNumber={
            profileCardNumber && !profileCardNumber.startsWith("24K-")
              ? profileCardNumber
              : `629115 062020015${(profileCardNumber?.replace(/\D/g, "").slice(-4) || card.cardId.slice(-4))}`
          }
          holderName={`${profileName || card.holderName} (Demo)`}
          locked={false}
        />

        {/* Points Summary Strip */}
        <section className="rounded-[22px] bg-white px-5 py-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-semibold text-[#636366]">
              Available 24K Points (Demo)
            </p>
            <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#92400E]">
              Good Payer
            </span>
          </div>
          <p className="mt-1 text-[32px] font-bold leading-tight text-[#042442] tabular-nums">
            {card.points.toLocaleString("en-PH")} pts
          </p>
          <p className="mt-0.5 text-[13px] font-semibold text-[#1D8A4E] tabular-nums">
            Puwedeng ibawas sa interest: {formatPesoExact(discountPeso)} (estimate)
          </p>
        </section>

        {/* Live Branch Queue Card */}
        <section className="rounded-[22px] bg-white px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-semibold text-[#636366]">
              Branch Queue (Demo)
            </p>
            {card.queueStatus === "serving" ? (
              <span className="rounded-full bg-[#E8F5E9] px-2.5 py-0.5 text-[12px] font-semibold text-[#1D8A4E]">
                Now Serving: {card.counterLabel ?? "Counter 2"}
              </span>
            ) : (
              <span className="rounded-full bg-[#EDF5FC] px-2.5 py-0.5 text-[12px] font-semibold text-[#0B63B2]">
                Est. {card.estimatedWaitMins} min wait
              </span>
            )}
          </div>
          <p className="mt-1.5 text-[19px] font-bold text-[#1C1C1E] tabular-nums">
            Queue #{card.queueNumber} ({card.slotTime})
          </p>
          <p className="mt-1 text-[13px] text-[#636366]">
            {card.branchName} • Pass LHUI-7K4M
          </p>
        </section>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={handleApplyToRedemption}
          className="min-h-[52px] w-full rounded-[16px] bg-[#0B63B2] px-5 text-center text-[15px] font-semibold text-white transition active:scale-[0.99] tabular-nums"
        >
          Gamitin sa Tubos (-{formatPesoExact(discountPeso)})
        </button>

        {/* Recent Activity List */}
        <section className="rounded-[22px] bg-white px-5 py-2">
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
                  <p className="text-[12px] text-[#636366]">{item.date}</p>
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

        <p className="text-center text-[12px] text-[#636366]">
          Estimate lang ang mga numero. Ang pawn ticket ang opisyal na basehan.
        </p>
      </div>
    </main>
  );
}
