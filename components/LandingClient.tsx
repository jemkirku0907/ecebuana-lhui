"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  MapPin,
  Settings,
} from "lucide-react";
import { usePreferences } from "@/lib/preferences";
import { apiUrl } from "@/lib/basePath";
import type { SupportedLocale } from "@/lib/demoData";

type OnboardingStep = 0 | 1 | 2;

const ONBOARDING_COPY = {
  tl: {
    brandSubtitle: "Sangla na Walang Pinsala",
    ctaWelcome: "Get Started",
    ctaContinueApp: "Buksan ang App",
    back: "Back",
    step1Label: "Step 1 of 2",
    step2Label: "Step 2 of 2",
    howTitle: "How eLhui works",
    howSubtitle: "Pawn to Ipon. Sangla na Walang Pinsala.",
    features: [
      {
        title: "Clear True Cost",
        body: "See principal, interest, and 24K savings upfront",
      },
      {
        title: "Pawn to Ipon Plan",
        body: "Gentle daily amounts that protect your capital",
      },
      {
        title: "Offline Branch Pass",
        body: "Fast QR redemption and free SMS reminders",
      },
    ],
    ctaSetup: "Set Up Preferences",
    ticketHint: "Already have a pawn ticket? You can link it anytime.",
    setupTitle: "I-set Up ang eLhui",
    setupSubtitle: "Piliin ang language at paalala na swak sa'yo.",
    langSection: "LANGUAGE NG APP",
    sample: 'Sample: "3 araw na lang · ₱780 na lang ang kulang."',
    prefSection: "GABAY AT PAALALA",
    voiceLabel: "Voice Guide (Listen)",
    smsLabel: "Libreng SMS Paalala",
    ctaFinish: "Gamitin at Magpatuloy",
    activeBadge: "Active",
    branches: "Branches",
    staff: "Para sa staff",
    resetDemo: "Reset demo",
    disclaimer:
      "Hackathon concept, not an official Cebuana Lhuillier product. Estimates only; pawn ticket is official.",
  },
  en: {
    brandSubtitle: "Pawn Without Harm",
    ctaWelcome: "Get Started",
    ctaContinueApp: "Open App",
    back: "Back",
    step1Label: "Step 1 of 2",
    step2Label: "Step 2 of 2",
    howTitle: "How eLhui works",
    howSubtitle: "Pawn to Ipon. Sangla na Walang Pinsala.",
    features: [
      {
        title: "Clear True Cost",
        body: "See principal, interest, and 24K savings upfront",
      },
      {
        title: "Pawn to Ipon Plan",
        body: "Gentle daily amounts that protect your capital",
      },
      {
        title: "Offline Branch Pass",
        body: "Fast QR redemption and free SMS reminders",
      },
    ],
    ctaSetup: "Set Up Preferences",
    ticketHint: "Already have a pawn ticket? You can link it anytime.",
    setupTitle: "Set Up eLhui",
    setupSubtitle: "Choose the language and reminders that fit you.",
    langSection: "APP LANGUAGE",
    sample: 'Sample: "3 days left · ₱780 remaining to redeem."',
    prefSection: "GUIDE & REMINDERS",
    voiceLabel: "Voice Guide (Listen)",
    smsLabel: "Free SMS Reminders",
    ctaFinish: "Apply & Continue",
    activeBadge: "Active",
    branches: "Branches",
    staff: "For staff",
    resetDemo: "Reset demo",
    disclaimer:
      "Hackathon concept, not an official Cebuana Lhuillier product. Estimates only; pawn ticket is official.",
  },
  ceb: {
    brandSubtitle: "Sangla nga Walay Kadaot",
    ctaWelcome: "Sugdi",
    ctaContinueApp: "Ablihi ang App",
    back: "Back",
    step1Label: "Step 1 of 2",
    step2Label: "Step 2 of 2",
    howTitle: "Unsaon paggamit sa eLhui",
    howSubtitle: "Pawn to Ipon. Sangla nga Walay Kadaot.",
    features: [
      {
        title: "Tin-aw nga True Cost",
        body: "Makita dayon ang principal, tubo, ug 24K nga diskwento",
      },
      {
        title: "Pawn to Ipon Plan",
        body: "Gaan nga adlaw-adlaw nga tigom para luwas ang puhunan",
      },
      {
        title: "Offline Branch Pass",
        body: "Paspas nga QR lukat ug libreng SMS pahinumdom",
      },
    ],
    ctaSetup: "I-set Up ang Preferences",
    ticketHint: "Naa na kay pawn ticket? Mahimo nimo i-link bisan kanus-a.",
    setupTitle: "I-set Up ang eLhui",
    setupSubtitle: "Pilia ang pinulongan ug pahinumdom nga haom nimo.",
    langSection: "PINULONGAN SA APP",
    sample: 'Sample: "3 ka adlaw na lang · ₱780 na lang ang kuwang."',
    prefSection: "GIYA UG PAHINUMDOM",
    voiceLabel: "Voice Guide (Paminawa)",
    smsLabel: "Libreng SMS Pahinumdom",
    ctaFinish: "Gamita ug Padayon",
    activeBadge: "Active",
    branches: "Branches",
    staff: "Para sa staff",
    resetDemo: "Reset demo",
    disclaimer:
      "Hackathon concept, not an official Cebuana Lhuillier product. Estimates only; pawn ticket is official.",
  },
} as const;

const LANGUAGE_OPTIONS: {
  id: SupportedLocale;
  title: string;
  subtitle: string;
}[] = [
  { id: "en", title: "English", subtitle: "Standard English" },
  { id: "tl", title: "Taglish", subtitle: "Conversational Tagalog-English" },
  { id: "ceb", title: "Bisaya", subtitle: "Binisaya / Cebuano" },
];

export function LandingClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    lang,
    setLang,
    voiceEnabled,
    setVoiceEnabled,
    notificationChannel,
    setNotificationChannel,
    hasSavedData,
    resetAllLocalDemoData,
  } = usePreferences();

  const [step, setStep] = useState<OnboardingStep>(0);

  // Preserve older deep links like /?view=truecost&card=24K-8841&pts=420&apply24k=1
  useEffect(() => {
    const viewParam = searchParams.get("view");
    const apply24k = searchParams.get("apply24k");
    if (viewParam || apply24k) {
      const qs = searchParams.toString();
      router.replace(`/app${qs ? `?${qs}` : ""}`);
    }
  }, [router, searchParams]);

  const c = ONBOARDING_COPY[lang];
  const smsEnabled = notificationChannel !== "off";

  const surfaceGradient =
    step === 2 && lang === "tl"
      ? "from-[#e9f4f3] to-[#f9fbfc]"
      : step === 2 && lang === "ceb"
        ? "from-[#eef2fa] to-[#f8fafc]"
        : "from-[#eaf1f9] to-[#f8fafc]";

  return (
    <main
      className={`mx-auto flex min-h-dvh w-full max-w-[390px] flex-col justify-between bg-gradient-to-b ${surfaceGradient} px-6 pb-20 pt-5 transition-colors duration-300`}
    >
      {/* TOP ZONE */}
      <header className="w-full">
        {step === 0 ? (
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-[#0b3d75] ring-1 ring-[#c7d4e3]/70">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0b3d75]" />
              eLhui Demo
            </span>
            <div className="flex items-center gap-2">
              <Link
                href="/branches"
                aria-label="Find a branch"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/80 text-[#0b3d75] ring-1 ring-[#c7d4e3]/70 transition hover:bg-white"
              >
                <MapPin className="h-4 w-4" />
              </Link>
              <Link
                href="/settings"
                aria-label="Open Settings"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/80 text-[#0b3d75] ring-1 ring-[#c7d4e3]/70 transition hover:bg-white"
              >
                <Settings className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between py-1">
            <button
              type="button"
              onClick={() => setStep((prev) => (prev === 2 ? 1 : 0))}
              className="inline-flex min-h-[36px] items-center gap-0.5 text-[13px] font-medium text-[#0b3d75] hover:opacity-80"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>{c.back}</span>
            </button>
            <span className="text-[12px] font-medium text-[#8c9eb2]">
              {step === 1 ? c.step1Label : c.step2Label}
            </span>
          </div>
        )}
      </header>

      {/* BODY ZONE */}
      {step === 0 && (
        <section className="animate-fade-up my-auto flex flex-col items-center py-6 text-center">
          {/* Mascot Hero */}
          <div className="relative mb-3 flex items-center justify-center">
            <div className="absolute h-40 w-40 rounded-full bg-[#0b3d75]/[0.07] blur-2xl" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={apiUrl("/mascot/lhui-mascot.png")}
              alt="Lhui eagle mascot"
              className="relative h-[196px] w-[196px] object-contain drop-shadow-[0_14px_22px_rgba(11,61,117,0.14)]"
            />
          </div>

          <div className="mb-1.5 flex items-center justify-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#0b3d75] text-[13px] font-bold text-white shadow-xs">
              eL
            </span>
            <h1 className="text-[32px] font-bold leading-[38px] tracking-tight text-[#0f1729]">
              eLhui
            </h1>
          </div>

          <p className="text-[12px] font-semibold uppercase tracking-[1.2px] text-[#0b3d75]">
            PAWN TO IPON
          </p>
          <p className="mt-1 text-[15px] leading-[22px] text-[#63738c]">
            {c.brandSubtitle}
          </p>
        </section>
      )}

      {step === 1 && (
        <section className="animate-fade-up my-auto flex w-full flex-col gap-7 py-6">
          <div className="flex flex-col gap-2">
            <h1 className="text-[24px] font-bold leading-[30px] tracking-tight text-[#0f1729]">
              {c.howTitle}
            </h1>
            <p className="text-[13.5px] leading-[20px] text-[#63738c]">
              {c.howSubtitle}
            </p>
          </div>

          <div className="flex flex-col gap-[22px]">
            {c.features.map((feat) => (
              <div key={feat.title} className="flex items-center gap-3.5">
                <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-[#0b3d75]/[0.08] text-[#0b3d75]">
                  <Check className="h-[18px] w-[18px] stroke-[2.2]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold leading-[19px] text-[#0f1729]">
                    {feat.title}
                  </p>
                  <p className="mt-0.5 text-[12.5px] leading-[18px] text-[#63738c]">
                    {feat.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="animate-fade-up my-auto flex w-full flex-col gap-[18px] py-4">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[23px] font-bold leading-[29px] tracking-tight text-[#0f1729]">
              {c.setupTitle}
            </h1>
            <p className="text-[13px] leading-[19px] text-[#63738c]">
              {c.setupSubtitle}
            </p>
          </div>

          {/* Language Card */}
          <div className="flex flex-col gap-2">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.63px] text-[#8c9eb2]">
              {c.langSection}
            </p>
            <div className="overflow-hidden rounded-[14px] border border-[#d9e3ed] bg-white divide-y divide-[#edf2f7]">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = lang === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLang(opt.id)}
                    className={`flex w-full items-center gap-3 px-3.5 py-3 text-left transition ${
                      active ? "bg-[#edf5ff]" : "bg-white hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-[1.8px] ${
                        active
                          ? "border-[#0b3d75] bg-white"
                          : "border-[#c7d1e0] bg-white"
                      }`}
                    >
                      {active && (
                        <span className="h-[9px] w-[9px] rounded-full bg-[#0b3d75]" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[13.5px] leading-[18px] text-[#0f1729] ${
                          active ? "font-semibold" : "font-medium"
                        }`}
                      >
                        {opt.title}
                      </p>
                      <p className="text-[11.5px] leading-[16px] text-[#63738c]">
                        {opt.subtitle}
                      </p>
                    </div>
                    {active && (
                      <span className="text-[11px] font-semibold text-[#0b3d75]">
                        {c.activeBadge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="text-[11.5px] leading-[16px] text-[#63738c]">
              {c.sample}
            </p>
          </div>

          {/* Guide & Reminders Card */}
          <div className="flex flex-col gap-2">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.63px] text-[#8c9eb2]">
              {c.prefSection}
            </p>
            <div className="overflow-hidden rounded-[14px] border border-[#d9e3ed] bg-white divide-y divide-[#edf2f7]">
              <button
                type="button"
                role="switch"
                aria-checked={voiceEnabled}
                onClick={() => setVoiceEnabled(!voiceEnabled)}
                className="flex w-full items-center justify-between px-3.5 py-3 text-left"
              >
                <span className="text-[13px] font-medium text-[#0f1729]">
                  {c.voiceLabel}
                </span>
                <span
                  className={`relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full transition-colors ${
                    voiceEnabled ? "bg-[#0b3d75]" : "bg-[#cbd5e1]"
                  }`}
                >
                  <span
                    className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-xs transition-transform ${
                      voiceEnabled ? "translate-x-[18px]" : "translate-x-[2px]"
                    }`}
                  />
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={smsEnabled}
                onClick={() =>
                  setNotificationChannel(smsEnabled ? "off" : "sms")
                }
                className="flex w-full items-center justify-between px-3.5 py-3 text-left"
              >
                <span className="text-[13px] font-medium text-[#0f1729]">
                  {c.smsLabel}
                </span>
                <span
                  className={`relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full transition-colors ${
                    smsEnabled ? "bg-[#0b3d75]" : "bg-[#cbd5e1]"
                  }`}
                >
                  <span
                    className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-xs transition-transform ${
                      smsEnabled ? "translate-x-[18px]" : "translate-x-[2px]"
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* BOTTOM ZONE */}
      <footer className="flex w-full flex-col items-center gap-3.5">
        {/* Step Indicator Dots */}
        <div
          className="flex items-center gap-1.5"
          role="tablist"
          aria-label="Onboarding steps"
        >
          {([0, 1, 2] as OnboardingStep[]).map((idx) => (
            <button
              key={idx}
              type="button"
              role="tab"
              aria-selected={step === idx}
              aria-label={`Step ${idx + 1}`}
              onClick={() => setStep(idx)}
              className={`h-[6px] rounded-full transition-all ${
                step === idx
                  ? "w-[18px] bg-[#0b3d75]"
                  : "w-[6px] bg-[#ccd6e3] hover:bg-[#9fb2c9]"
              }`}
            />
          ))}
        </div>

        {/* Primary CTA */}
        {step === 0 && (
          <button
            type="button"
            onClick={() => setStep(1)}
            className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#0b3d75] text-[14px] font-semibold text-white shadow-sm transition hover:bg-[#0B5ED7]"
          >
            <span>{c.ctaWelcome}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        )}

        {step === 1 && (
          <>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#0b3d75] text-[14px] font-semibold text-white shadow-sm transition hover:bg-[#0B5ED7]"
            >
              <span>{c.ctaSetup}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <p className="text-center text-[12px] leading-[16px] text-[#8c9eb2]">
              {c.ticketHint}
            </p>
          </>
        )}

        {step === 2 && (
          <Link
            href="/app"
            className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#0b3d75] text-[14px] font-semibold text-white shadow-sm transition hover:bg-[#0B5ED7]"
          >
            <span>{c.ctaFinish}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}

        {/* Quick Links & Hackathon Note */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-0.5 text-[11.5px]">
          <Link
            href="/app"
            className="font-semibold text-[#0b3d75] hover:underline"
          >
            {c.ctaContinueApp}
          </Link>
          <Link
            href="/branches"
            className="font-medium text-[#63738c] hover:text-[#0b3d75]"
          >
            {c.branches}
          </Link>
          <Link
            href="/branch"
            className="font-medium text-[#8c9eb2] hover:text-[#0b3d75]"
          >
            {c.staff}
          </Link>
          {hasSavedData && (
            <button
              type="button"
              onClick={resetAllLocalDemoData}
              className="font-medium text-red-600 hover:underline"
            >
              {c.resetDemo}
            </button>
          )}
        </div>

        <p className="max-w-[310px] text-center text-[10.5px] leading-[14px] text-[#8c9eb2]">
          {c.disclaimer}
        </p>
      </footer>
    </main>
  );
}
