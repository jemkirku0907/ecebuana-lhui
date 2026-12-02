"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  ChevronLeft,
  Contrast,
  CreditCard,
  Info,
  Languages,
  LogOut,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Type,
  User,
  Volume2,
  FlaskConical,
} from "lucide-react";
import { usePreferences, type NotificationChannel } from "@/lib/preferences";
import type { SupportedLocale } from "@/lib/demoData";
import { getBranchById } from "@/lib/branches";
import { apiUrl } from "@/lib/basePath";
import {
  DEFAULT_ACCOUNT_PROFILE,
  DEFAULT_DEMO_CARD_ID,
  extractCardRouteId,
  formatMobile,
  isValidBirthdate,
  isValidEmail,
  logOut,
  normalize24kCardNumber,
  normalizePhMobile,
  readAccountProfile,
  saveAccountProfile,
  type AccountProfile,
} from "@/lib/auth";

export function SettingsClient() {
  const router = useRouter();
  const {
    lang,
    textSize,
    highContrast,
    simplifiedUi,
    notificationChannel,
    notifyMaturity,
    notifyMissedIpon,
    notifyBranchUpdates,
    voiceEnabled,
    demoMode,
    selectedBranchId,
    speechSupported,
    setLang,
    setTextSize,
    setHighContrast,
    setSimplifiedUi,
    setNotificationChannel,
    setNotifyMaturity,
    setNotifyMissedIpon,
    setNotifyBranchUpdates,
    setVoiceEnabled,
    setDemoMode,
    resetAllLocalDemoData,
  } = usePreferences();

  const [account, setAccount] = useState<AccountProfile>(DEFAULT_ACCOUNT_PROFILE);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountSaved, setAccountSaved] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  const selectedBranch = getBranchById(selectedBranchId);

  useEffect(() => {
    setAccount(readAccountProfile());
  }, []);

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    setAccountError(null);

    const trimmedName = account.fullName.trim();
    if (trimmedName.length < 2) {
      setAccountError("Enter your full name (at least 2 characters).");
      return;
    }

    const normalizedMobile = normalizePhMobile(account.mobile);
    if (!normalizedMobile) {
      setAccountError("Enter a valid PH mobile number (09XX XXX XXXX).");
      return;
    }

    const trimmedEmail = account.email.trim();
    if (trimmedEmail && !isValidEmail(trimmedEmail)) {
      setAccountError("Enter a valid email address.");
      return;
    }

    if (account.birthdate.trim() && !isValidBirthdate(account.birthdate)) {
      setAccountError("Enter a valid birthdate (must be 18 or older).");
      return;
    }

    let finalCard = DEFAULT_DEMO_CARD_ID;
    let cardAutoAssigned = true;
    if (account.cardNumber.trim()) {
      const normalizedCard = normalize24kCardNumber(account.cardNumber);
      if (!normalizedCard) {
        setAccountError(
          "Enter a valid 24K card ID (e.g. 24K-8841) or 8-16 digit card number."
        );
        return;
      }
      finalCard = normalizedCard;
      cardAutoAssigned = false;
    }

    const updated = saveAccountProfile({
      fullName: trimmedName,
      mobile: formatMobile(normalizedMobile),
      email: trimmedEmail,
      cardNumber: finalCard,
      cardAutoAssigned,
      birthdate: account.birthdate.trim(),
      address: account.address.trim(),
      preferredBranchId: selectedBranchId,
    });
    setAccount(updated);
    setAccountSaved(true);
    setTimeout(() => setAccountSaved(false), 2500);
  };

  const handleConfirmReset = async () => {
    resetAllLocalDemoData();
    setAccount(DEFAULT_ACCOUNT_PROFILE);
    setAccountError(null);
    setConfirmReset(false);
    setResetDone(true);
    try {
      await Promise.all([
        fetch(apiUrl("/api/pass/LHUI-7K4M"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reset: true }),
        }),
        fetch(apiUrl("/api/card/24K-8841"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reset" }),
        }),
      ]);
    } catch {
      // Offline-safe
    }
    setTimeout(() => setResetDone(false), 3000);
  };

  const title =
    lang === "ceb"
      ? "Mga Settings"
      : lang === "en"
        ? "Settings"
        : "Settings";

  return (
    <main className="mx-auto min-h-screen w-full max-w-[390px] bg-[#F4F6F9] pb-24">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-4 py-3.5">
        <div className="flex items-center justify-between">
          <Link
            href="/app"
            className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-[#0B5ED7]"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{lang === "en" ? "Back" : "Bumalik"}</span>
          </Link>
          <h1 className="text-base font-bold text-slate-900">{title}</h1>
          <Link
            href="/app"
            className="inline-flex min-h-[44px] items-center text-xs font-semibold text-slate-500 hover:text-slate-900"
          >
            Home
          </Link>
        </div>
      </header>

      <div className="space-y-4 px-4 py-4">
        {resetDone && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Na-reset na ang demo data.</span>
          </div>
        )}

        {/* Account Settings */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <User className="h-4 w-4 text-[#0B5ED7]" />
              <span>Account Settings</span>
            </div>
            <div className="flex items-center gap-1.5">
              {account.smsVerifiedAt && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  <ShieldCheck className="h-3 w-3" />
                  <span>SMS Verified</span>
                </span>
              )}
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                Demo Profile
              </span>
            </div>
          </div>

          <form onSubmit={handleSaveAccount} className="mt-3 space-y-2.5">
            <div>
              <label className="text-[11px] font-semibold text-slate-500">
                Full Name
              </label>
              <input
                type="text"
                required
                value={account.fullName}
                onChange={(e) => {
                  setAccount((prev) => ({ ...prev, fullName: e.target.value }));
                  setAccountError(null);
                }}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-semibold text-slate-500">
                  Mobile Number (SMS)
                </label>
                <input
                  type="tel"
                  required
                  value={account.mobile}
                  onChange={(e) => {
                    setAccount((prev) => ({ ...prev, mobile: e.target.value }));
                    setAccountError(null);
                  }}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 tabular-nums"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500">
                  Email Address
                </label>
                <input
                  type="email"
                  value={account.email}
                  onChange={(e) => {
                    setAccount((prev) => ({ ...prev, email: e.target.value }));
                    setAccountError(null);
                  }}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-semibold text-slate-500">
                  24K Card Number
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={account.cardNumber}
                  onChange={(e) => {
                    setAccount((prev) => ({
                      ...prev,
                      cardNumber: e.target.value,
                    }));
                    setAccountError(null);
                  }}
                  placeholder="24K-8841"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-900 tabular-nums"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={account.birthdate}
                  onChange={(e) => {
                    setAccount((prev) => ({
                      ...prev,
                      birthdate: e.target.value,
                    }));
                    setAccountError(null);
                  }}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-500">
                Home Address
              </label>
              <input
                type="text"
                maxLength={140}
                value={account.address}
                onChange={(e) =>
                  setAccount((prev) => ({ ...prev, address: e.target.value }))
                }
                placeholder="Barangay, City"
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900"
              />
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex min-w-0 items-center gap-1.5 text-slate-600">
                  <CreditCard className="h-3.5 w-3.5 shrink-0 text-[#0B5ED7]" />
                  <span className="truncate">
                    24K Card:{" "}
                    <strong className="font-mono text-slate-900">
                      {account.cardNumber || DEFAULT_DEMO_CARD_ID}
                    </strong>
                  </span>
                </span>
                <Link
                  href={`/card/${extractCardRouteId(account.cardNumber)}`}
                  className="shrink-0 font-semibold text-[#0B5ED7] hover:underline"
                >
                  Open Card
                </Link>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex min-w-0 items-center gap-1.5 text-slate-600">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0B5ED7]" />
                  <span className="truncate">{selectedBranch.name}</span>
                </span>
                <Link
                  href="/branches"
                  className="shrink-0 font-semibold text-[#0B5ED7] hover:underline"
                >
                  Change
                </Link>
              </div>
            </div>

            {accountError && (
              <p role="alert" className="text-xs font-semibold text-[#D70015]">
                {accountError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="submit"
                className="min-h-[44px] w-full rounded-xl bg-[#0B5ED7] text-xs font-bold text-white shadow-xs transition hover:bg-[#003876]"
              >
                {lang === "en" ? "Save Account" : "I-save"}
              </button>
              <button
                type="button"
                onClick={() => {
                  logOut();
                  router.replace("/login");
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 text-xs font-bold text-red-700 transition hover:bg-red-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Log Out</span>
              </button>
            </div>

            {accountSaved && (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {lang === "en"
                    ? "Account settings saved locally (Demo)."
                    : "Na-save na ang account settings (Demo)."}
                </span>
              </p>
            )}
          </form>
        </section>

        {/* Wika / Language */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Languages className="h-4 w-4 text-[#0B5ED7]" />
            <span>Wika / Language</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Agad na mababago ang wika sa lahat ng screen, SMS preview, at sagot
            ni Lhui.
          </p>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {(
              [
                { id: "tl", label: "Taglish" },
                { id: "ceb", label: "Bisaya" },
                { id: "en", label: "English" },
              ] as Array<{ id: SupportedLocale; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLang(opt.id)}
                className={`min-h-[48px] rounded-xl border text-sm font-semibold transition ${
                  lang === opt.id
                    ? "border-[#0B5ED7] bg-[#0B5ED7] text-white shadow-xs"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Laki ng text */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Type className="h-4 w-4 text-[#0B5ED7]" />
            <span>Laki ng text</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(
              [
                { id: "normal", label: "Normal" },
                { id: "large", label: "Malaki" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTextSize(opt.id)}
                className={`min-h-[48px] rounded-xl border text-sm font-semibold transition ${
                  textSize === opt.id
                    ? "border-[#0B5ED7] bg-blue-50 text-[#003876]"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* High-Contrast & Simplified UI (Accessibility) */}
        <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Contrast className="h-4 w-4 text-[#0B5ED7]" />
            <span>Accessibility</span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900">
                High-contrast mode
              </p>
              <p className="text-xs text-slate-500">
                Mas malinaw na kulay at borders para madaling basahin.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={highContrast}
              onClick={() => setHighContrast(!highContrast)}
              className={`h-7 w-12 shrink-0 rounded-full p-0.5 transition ${
                highContrast ? "bg-[#0B5ED7]" : "bg-slate-300"
              }`}
            >
              <div
                className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${
                  highContrast ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900">
                Simplified UI
              </p>
              <p className="text-xs text-slate-500">
                Mas maikling paliwanag at mas kaunting detalye sa bawat screen.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={simplifiedUi}
              onClick={() => setSimplifiedUi(!simplifiedUi)}
              className={`h-7 w-12 shrink-0 rounded-full p-0.5 transition ${
                simplifiedUi ? "bg-[#0B5ED7]" : "bg-slate-300"
              }`}
            >
              <div
                className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${
                  simplifiedUi ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </section>

        {/* SMS & Push Notifications */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Bell className="h-4 w-4 text-[#0B5ED7]" />
            <span>SMS &amp; Push Notifications (Demo)</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Piliin kung paano ka makakatanggap ng paalala bago ang maturity date
            o kapag may nalaktawang ipon.
          </p>

          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {(
              [
                { id: "sms", label: "SMS" },
                { id: "push", label: "Push" },
                { id: "both", label: "Both" },
                { id: "off", label: "Off" },
              ] as Array<{ id: NotificationChannel; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setNotificationChannel(opt.id)}
                className={`min-h-[44px] rounded-xl border text-xs font-semibold transition ${
                  notificationChannel === opt.id
                    ? "border-[#0B5ED7] bg-[#0B5ED7] text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs">
            <label className="flex min-h-[36px] items-center justify-between gap-2">
              <span className="font-medium text-slate-800">
                Maturity &amp; deadline reminders
              </span>
              <input
                type="checkbox"
                checked={notifyMaturity}
                onChange={(e) => setNotifyMaturity(e.target.checked)}
                className="h-4 w-4 accent-[#0B5ED7]"
              />
            </label>
            <label className="flex min-h-[36px] items-center justify-between gap-2">
              <span className="font-medium text-slate-800">
                Missed ipon contribution nudges
              </span>
              <input
                type="checkbox"
                checked={notifyMissedIpon}
                onChange={(e) => setNotifyMissedIpon(e.target.checked)}
                className="h-4 w-4 accent-[#0B5ED7]"
              />
            </label>
            <label className="flex min-h-[36px] items-center justify-between gap-2">
              <span className="font-medium text-slate-800">
                Branch announcements &amp; queue updates
              </span>
              <input
                type="checkbox"
                checked={notifyBranchUpdates}
                onChange={(e) => setNotifyBranchUpdates(e.target.checked)}
                className="h-4 w-4 accent-[#0B5ED7]"
              />
            </label>
          </div>
        </section>

        {/* Boses */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Volume2 className="h-4 w-4 text-[#0B5ED7]" />
                <span>Boses (Read-aloud)</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {speechSupported
                  ? "Ipakita ang Listen button para basahin nang malakas ang paliwanag."
                  : "Hindi suportado ng browser na ito ang speech synthesis."}
              </p>
            </div>
            {speechSupported && (
              <button
                type="button"
                role="switch"
                aria-checked={voiceEnabled}
                onClick={() => setVoiceEnabled(!voiceEnabled)}
                className={`h-7 w-12 shrink-0 rounded-full p-0.5 transition ${
                  voiceEnabled ? "bg-[#0B5ED7]" : "bg-slate-300"
                }`}
              >
                <div
                  className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${
                    voiceEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            )}
          </div>
        </section>

        {/* Demo Mode + Reset */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <FlaskConical className="h-4 w-4 text-[#0B5ED7]" />
                <span>Demo mode</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Gumagamit ng sample data para sa Marites demo at simulated
                payments.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={demoMode}
              onClick={() => setDemoMode(!demoMode)}
              className={`h-7 w-12 shrink-0 rounded-full p-0.5 transition ${
                demoMode ? "bg-[#0B5ED7]" : "bg-slate-300"
              }`}
            >
              <div
                className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${
                  demoMode ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="mt-3.5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 hover:bg-red-100"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset demo</span>
          </button>
        </section>

        {/* Privacy */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            <span>Privacy</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Ang wika, laki ng text, napiling branch, at demo ipon ay naka-save
            lang sa browser mo (localStorage). Walang totoong card number,
            valid ID, o lokasyon na sine-save sa server.
          </p>
          <div className="mt-2.5 flex gap-4 text-xs font-semibold">
            <Link href="/terms" className="text-[#0B5ED7] hover:underline">
              Terms and Conditions
            </Link>
            <Link href="/privacy" className="text-[#0B5ED7] hover:underline">
              Privacy Policy
            </Link>
          </div>
        </section>

        {/* Tungkol sa app */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Info className="h-4 w-4 text-[#0B5ED7]" />
            <span>Tungkol sa app</span>
          </div>
          <p className="mt-1.5 text-xs font-semibold text-slate-900">
            eLhui: Pawn to Ipon v1.1.0 (Hackathon Demo)
          </p>
          <p className="mt-1 text-xs text-slate-500">
            eLhui is a hackathon concept, not an official Cebuana Lhuillier
            product. Estimate lang ang mga numero. Ang pawn ticket ang opisyal
            na batayan.
          </p>
        </section>
      </div>

      {/* Confirm Reset Dialog */}
      {confirmReset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Reset Demo"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center"
        >
          <div className="w-full max-w-[358px] rounded-[24px] bg-white p-5 shadow-2xl">
            <h2 className="text-base font-bold text-slate-900">
              I-reset ang demo data?
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              Ibabalik nito ang wika sa Taglish, napiling branch, at ang Marites
              demo ticket sa simula.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[48px] rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="min-h-[48px] rounded-xl bg-red-600 text-xs font-bold text-white"
              >
                Oo, i-reset
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
