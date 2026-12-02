"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { SupportedLocale } from "./demoData";

export type TextSizeMode = "normal" | "large";
export type NotificationChannel = "sms" | "push" | "both" | "off";

export interface LhuiPreferences {
  lang: SupportedLocale;
  textSize: TextSizeMode;
  highContrast: boolean;
  simplifiedUi: boolean;
  notificationChannel: NotificationChannel;
  notifyMaturity: boolean;
  notifyMissedIpon: boolean;
  notifyBranchUpdates: boolean;
  voiceEnabled: boolean;
  demoMode: boolean;
  selectedBranchId: string;
  hasSavedData: boolean;
  speechSupported: boolean;
  setLang: (lang: SupportedLocale) => void;
  setTextSize: (size: TextSizeMode) => void;
  setHighContrast: (enabled: boolean) => void;
  setSimplifiedUi: (enabled: boolean) => void;
  setNotificationChannel: (channel: NotificationChannel) => void;
  setNotifyMaturity: (enabled: boolean) => void;
  setNotifyMissedIpon: (enabled: boolean) => void;
  setNotifyBranchUpdates: (enabled: boolean) => void;
  setVoiceEnabled: (enabled: boolean) => void;
  setDemoMode: (enabled: boolean) => void;
  setSelectedBranchId: (branchId: string) => void;
  markHasSavedData: () => void;
  resetAllLocalDemoData: () => void;
}

const LANG_KEY = "lhui.lang";
const TEXT_SIZE_KEY = "lhui.textSize";
const HIGH_CONTRAST_KEY = "lhui.highContrast";
const SIMPLIFIED_KEY = "lhui.simplifiedUi";
const NOTIF_CHANNEL_KEY = "lhui.notifChannel";
const VOICE_KEY = "lhui.voice";
const DEMO_KEY = "lhui.demoMode";
const BRANCH_KEY = "lhui.selectedBranchId";
const SAVED_KEY = "lhui.hasSavedData";

const DEFAULT_BRANCH_ID = "br-bgc-market";

const PreferencesContext = createContext<LhuiPreferences | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<SupportedLocale>("tl");
  const [textSize, setTextSizeState] = useState<TextSizeMode>("normal");
  const [highContrast, setHighContrastState] = useState<boolean>(false);
  const [simplifiedUi, setSimplifiedUiState] = useState<boolean>(false);
  const [notificationChannel, setNotificationChannelState] =
    useState<NotificationChannel>("sms");
  const [notifyMaturity, setNotifyMaturity] = useState<boolean>(true);
  const [notifyMissedIpon, setNotifyMissedIpon] = useState<boolean>(true);
  const [notifyBranchUpdates, setNotifyBranchUpdates] = useState<boolean>(true);
  const [voiceEnabled, setVoiceEnabledState] = useState<boolean>(true);
  const [demoMode, setDemoModeState] = useState<boolean>(true);
  const [selectedBranchId, setSelectedBranchIdState] =
    useState<string>(DEFAULT_BRANCH_ID);
  const [hasSavedData, setHasSavedData] = useState<boolean>(false);
  const [speechSupported, setSpeechSupported] = useState<boolean>(false);

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem(LANG_KEY);
      if (savedLang === "tl" || savedLang === "ceb" || savedLang === "en") {
        setLangState(savedLang);
      }

      const savedSize = localStorage.getItem(TEXT_SIZE_KEY);
      if (savedSize === "normal" || savedSize === "large") {
        setTextSizeState(savedSize);
      }

      if (localStorage.getItem(HIGH_CONTRAST_KEY) === "true") {
        setHighContrastState(true);
      }

      if (localStorage.getItem(SIMPLIFIED_KEY) === "true") {
        setSimplifiedUiState(true);
      }

      const savedNotif = localStorage.getItem(NOTIF_CHANNEL_KEY);
      if (
        savedNotif === "sms" ||
        savedNotif === "push" ||
        savedNotif === "both" ||
        savedNotif === "off"
      ) {
        setNotificationChannelState(savedNotif);
      }

      const savedVoice = localStorage.getItem(VOICE_KEY);
      if (savedVoice === "false") {
        setVoiceEnabledState(false);
      }

      const savedDemo = localStorage.getItem(DEMO_KEY);
      if (savedDemo === "false") {
        setDemoModeState(false);
      }

      const savedBranch = localStorage.getItem(BRANCH_KEY);
      if (savedBranch) {
        setSelectedBranchIdState(savedBranch);
      }

      if (localStorage.getItem(SAVED_KEY) === "1") {
        setHasSavedData(true);
      }
    } catch {
      // Ignore storage errors
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      setSpeechSupported(true);
    }
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("text-large", textSize === "large");
    document.documentElement.classList.toggle("high-contrast", highContrast);
  }, [textSize, highContrast]);

  const setHighContrast = useCallback((next: boolean) => {
    setHighContrastState(next);
    try {
      localStorage.setItem(HIGH_CONTRAST_KEY, String(next));
    } catch {
      // Ignore
    }
  }, []);

  const setSimplifiedUi = useCallback((next: boolean) => {
    setSimplifiedUiState(next);
    try {
      localStorage.setItem(SIMPLIFIED_KEY, String(next));
    } catch {
      // Ignore
    }
  }, []);

  const setNotificationChannel = useCallback((next: NotificationChannel) => {
    setNotificationChannelState(next);
    try {
      localStorage.setItem(NOTIF_CHANNEL_KEY, next);
    } catch {
      // Ignore
    }
  }, []);

  const setLang = useCallback((next: SupportedLocale) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // Ignore
    }
  }, []);

  const setTextSize = useCallback((next: TextSizeMode) => {
    setTextSizeState(next);
    try {
      localStorage.setItem(TEXT_SIZE_KEY, next);
    } catch {
      // Ignore
    }
  }, []);

  const setVoiceEnabled = useCallback((next: boolean) => {
    setVoiceEnabledState(next);
    try {
      localStorage.setItem(VOICE_KEY, String(next));
    } catch {
      // Ignore
    }
  }, []);

  const setDemoMode = useCallback((next: boolean) => {
    setDemoModeState(next);
    try {
      localStorage.setItem(DEMO_KEY, String(next));
    } catch {
      // Ignore
    }
  }, []);

  const setSelectedBranchId = useCallback((branchId: string) => {
    setSelectedBranchIdState(branchId);
    try {
      localStorage.setItem(BRANCH_KEY, branchId);
    } catch {
      // Ignore
    }
  }, []);

  const markHasSavedData = useCallback(() => {
    setHasSavedData(true);
    try {
      localStorage.setItem(SAVED_KEY, "1");
    } catch {
      // Ignore
    }
  }, []);

  const resetAllLocalDemoData = useCallback(() => {
    setLangState("tl");
    setTextSizeState("normal");
    setHighContrastState(false);
    setSimplifiedUiState(false);
    setNotificationChannelState("sms");
    setVoiceEnabledState(true);
    setDemoModeState(true);
    setSelectedBranchIdState(DEFAULT_BRANCH_ID);
    setHasSavedData(false);
    try {
      localStorage.removeItem(LANG_KEY);
      localStorage.removeItem(TEXT_SIZE_KEY);
      localStorage.removeItem(HIGH_CONTRAST_KEY);
      localStorage.removeItem(SIMPLIFIED_KEY);
      localStorage.removeItem(NOTIF_CHANNEL_KEY);
      localStorage.removeItem(VOICE_KEY);
      localStorage.removeItem(DEMO_KEY);
      localStorage.removeItem(BRANCH_KEY);
      localStorage.removeItem(SAVED_KEY);
      localStorage.removeItem("lhui_nfc_card_24K-8841");
      localStorage.removeItem("lhui.langHintDismissed");
      localStorage.removeItem("lhui.portfolio.v1");
      localStorage.removeItem("lhui.transactions.v1");
      localStorage.removeItem("lhui.goals.v1");
      localStorage.removeItem("lhui.account.v1");
      localStorage.removeItem("lhui.auth.v1");
      localStorage.removeItem("lhui.auth.failedAttempts");
      localStorage.removeItem("lhui.auth.cooldownUntil");
      sessionStorage.removeItem("lhui.auth.unlocked");
      sessionStorage.removeItem("lhui.chat.customer");
      sessionStorage.removeItem("lhui.chat.staff");
      sessionStorage.removeItem("lhui.chat.history.customer");
      sessionStorage.removeItem("lhui.chat.history.staff");
      window.dispatchEvent(new CustomEvent("lhui:reset"));
    } catch {
      // Ignore
    }
  }, []);

  const value = useMemo<LhuiPreferences>(
    () => ({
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
      hasSavedData,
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
      setSelectedBranchId,
      markHasSavedData,
      resetAllLocalDemoData,
    }),
    [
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
      hasSavedData,
      speechSupported,
      setLang,
      setTextSize,
      setHighContrast,
      setSimplifiedUi,
      setNotificationChannel,
      setVoiceEnabled,
      setDemoMode,
      setSelectedBranchId,
      markHasSavedData,
      resetAllLocalDemoData,
    ]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): LhuiPreferences {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within PreferencesProvider");
  }
  return ctx;
}
