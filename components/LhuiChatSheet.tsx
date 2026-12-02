"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  History,
  ImagePlus,
  Send,
  SquarePen,
  Volume2,
  X,
} from "lucide-react";
import { usePreferences } from "@/lib/preferences";
import {
  INITIAL_CARD_STATE,
  MARITES_TICKET,
  type CardState,
} from "@/lib/demoData";
import { calculatePawnCosts } from "@/lib/cost";
import { buildIponPlans, calculateFundingProgress } from "@/lib/plan";
import { evaluateDebtTrapRisk } from "@/lib/risk";
import { getBranchById, isOpenNow } from "@/lib/branches";
import {
  getQuickReplies,
  runLhuiChatFallback,
  runLhuiImageEstimateFallback,
  type LhuiChatAction,
  type LhuiChatContext,
  type LhuiScreenId,
} from "@/lib/lhuiChat";
import { apiUrl } from "@/lib/basePath";
import { speakWithElevenLabsOrFallback } from "@/lib/tts";
import { TurnstileGate } from "@/components/TurnstileGate";
import { AnimatedLhuiMascot } from "@/components/AnimatedLhuiMascot";

function LhuiMascotFace({
  size = 34,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      style={{ width: size, height: size }}
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EAF1F9] ring-1 ring-[#0B3D75]/15 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={apiUrl("/mascot/lhui-mascot.png")}
        alt="Lhui mascot"
        className="h-full w-full object-contain select-none"
        style={{ transform: "scale(2.15) translate(-9%, 22%)" }}
      />
    </span>
  );
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  imagePreview?: string;
  actions?: LhuiChatAction[];
}

interface PendingImage {
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  base64: string;
  previewUrl: string;
  fileName: string;
}

interface SavedChatThread {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

const MAX_MESSAGES = 20;
const MAX_THREADS = 10;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const CHAT_STORAGE_PREFIX = "lhui.chat.";
const HISTORY_STORAGE_PREFIX = "lhui.chat.history.";

// In-memory session cache so closing the sheet or switching routes never loses messages
// (including uploaded image previews), backed by sessionStorage for full reloads.
const memoryChatCache: Record<"customer" | "staff", ChatMessage[]> = {
  customer: [],
  staff: [],
};

const memoryHistoryCache: Record<"customer" | "staff", SavedChatThread[]> = {
  customer: [],
  staff: [],
};

function readStoredHistory(mode: "customer" | "staff"): SavedChatThread[] {
  if (memoryHistoryCache[mode].length > 0) {
    return memoryHistoryCache[mode];
  }
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(`${HISTORY_STORAGE_PREFIX}${mode}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const valid = parsed.slice(0, MAX_THREADS) as SavedChatThread[];
      memoryHistoryCache[mode] = valid;
      return valid;
    }
  } catch {
    // Ignore
  }
  return [];
}

function writeStoredHistory(
  mode: "customer" | "staff",
  threads: SavedChatThread[]
) {
  const trimmed = threads.slice(0, MAX_THREADS);
  memoryHistoryCache[mode] = trimmed;
  if (typeof window === "undefined") return;
  const key = `${HISTORY_STORAGE_PREFIX}${mode}`;
  try {
    sessionStorage.setItem(key, JSON.stringify(trimmed));
  } catch {
    try {
      const compact = trimmed.map((t) => ({
        ...t,
        messages: t.messages.map(({ imagePreview: _img, ...rest }) => rest),
      }));
      sessionStorage.setItem(key, JSON.stringify(compact));
    } catch {
      // Ignore
    }
  }
}

function readStoredMessages(mode: "customer" | "staff"): ChatMessage[] {
  if (memoryChatCache[mode].length > 0) {
    return memoryChatCache[mode];
  }
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(`${CHAT_STORAGE_PREFIX}${mode}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const valid = parsed.slice(-MAX_MESSAGES) as ChatMessage[];
      memoryChatCache[mode] = valid;
      return valid;
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function writeStoredMessages(
  mode: "customer" | "staff",
  messages: ChatMessage[]
) {
  const trimmed = messages.slice(-MAX_MESSAGES);
  memoryChatCache[mode] = trimmed;
  if (typeof window === "undefined") return;
  const key = `${CHAT_STORAGE_PREFIX}${mode}`;
  try {
    sessionStorage.setItem(key, JSON.stringify(trimmed));
  } catch {
    // Fallback without base64 image previews if sessionStorage quota is exceeded
    try {
      const compact = trimmed.map(({ imagePreview: _img, ...rest }) => rest);
      sessionStorage.setItem(key, JSON.stringify(compact));
    } catch {
      // Ignore
    }
  }
}

function clearStoredMessages(mode: "customer" | "staff") {
  memoryChatCache[mode] = [];
  memoryHistoryCache[mode] = [];
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(`${CHAT_STORAGE_PREFIX}${mode}`);
    sessionStorage.removeItem(`${HISTORY_STORAGE_PREFIX}${mode}`);
  } catch {
    // Ignore
  }
}

interface LhuiChatPanelProps {
  mode?: "customer" | "staff";
  contextOverride?: Partial<LhuiChatContext>;
  onClose?: () => void;
  embedded?: boolean;
}

export function LhuiChatPanel({
  mode = "customer",
  contextOverride,
  onClose,
  embedded = false,
}: LhuiChatPanelProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { lang, voiceEnabled, speechSupported, selectedBranchId } =
    usePreferences();

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    readStoredMessages(mode)
  );
  const [historyThreads, setHistoryThreads] = useState<SavedChatThread[]>(() =>
    readStoredHistory(mode)
  );
  const [showHistory, setShowHistory] = useState(false);
  const [input, setInput] = useState("");
  const [pendingImage, setPendingImage] = useState<PendingImage | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Set when /api/lhui needs the Cloudflare check before Gemini can answer.
  const [pendingVerifyText, setPendingVerifyText] = useState<string | null>(
    null
  );
  const [pointsBalance, setPointsBalance] = useState<number>(
    INITIAL_CARD_STATE.points
  );
  const listRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync live points from localStorage if updated
  useEffect(() => {
    try {
      const raw = localStorage.getItem("lhui_nfc_card_24K-8841");
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<CardState>;
        if (typeof parsed.points === "number") {
          setPointsBalance(parsed.points);
        }
      }
    } catch {
      // Ignore
    }
  }, [pathname, searchParams]);

  // Persist chat history across route changes and sheet close/reopen
  useEffect(() => {
    writeStoredMessages(mode, messages);
  }, [mode, messages]);

  useEffect(() => {
    writeStoredHistory(mode, historyThreads);
  }, [mode, historyThreads]);

  // Clear session history on Reset Demo event
  useEffect(() => {
    const onReset = () => {
      clearStoredMessages("customer");
      clearStoredMessages("staff");
      setMessages([]);
      setHistoryThreads([]);
      setShowHistory(false);
    };
    window.addEventListener("lhui:reset", onReset);
    return () => window.removeEventListener("lhui:reset", onReset);
  }, []);

  const archiveCurrentIfNeeded = useCallback(
    (currentMsgs: ChatMessage[]) => {
      if (currentMsgs.length === 0) return;
      const firstUser = currentMsgs.find((m) => m.role === "user");
      const title = (firstUser?.text || "Chat with Lhui").slice(0, 48);
      const timeLabel = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      const entry: SavedChatThread = {
        id: `thread-${Date.now()}`,
        title,
        updatedAt: timeLabel,
        messages: currentMsgs,
      };
      setHistoryThreads((prev) => [entry, ...prev].slice(0, MAX_THREADS));
    },
    []
  );

  const handleNewChat = () => {
    archiveCurrentIfNeeded(messages);
    setMessages([]);
    setPendingImage(null);
    setUploadError(null);
    setShowHistory(false);
  };

  const handleOpenThread = (thread: SavedChatThread) => {
    if (messages.length > 0) {
      archiveCurrentIfNeeded(messages);
    }
    setHistoryThreads((prev) => prev.filter((t) => t.id !== thread.id));
    setMessages(thread.messages);
    setShowHistory(false);
  };

  const currentScreen: LhuiScreenId = useMemo(() => {
    if (mode === "staff") return "staff";
    if (pathname.startsWith("/branches")) return "branches";
    if (pathname.startsWith("/settings")) return "settings";
    if (pathname.startsWith("/card")) return "card";
    if (pathname.startsWith("/branch")) return "staff";
    if (pathname.startsWith("/app")) {
      const view = searchParams.get("view");
      if (view === "truecost") return "true-cost";
      if (view === "plan") return "plan";
      if (view === "pass") return "branch-pass";
      return "home";
    }
    return "landing";
  }, [mode, pathname, searchParams]);

  const lhuiContext: LhuiChatContext = useMemo(() => {
    const ticket = MARITES_TICKET;
    const costs = calculatePawnCosts({
      principal: ticket.principal,
      monthlyRate: ticket.monthlyRate,
      renewals: ticket.renewals,
      daysLeft: ticket.daysLeft,
      points24k: pointsBalance,
      applyPointsDiscount: true,
    });
    const progress = calculateFundingProgress(
      ticket.savedAmount,
      costs.redeemToday
    );
    const plans = buildIponPlans({
      targetRedeemAmount: costs.redeemToday,
      savedAmount: ticket.savedAmount,
      dailyIncome: ticket.dailyIncome,
      daysLeft: ticket.daysLeft,
    });
    const activePlan =
      plans.find((p) => p.id === ticket.selectedPlan) ?? plans[1];
    const risk = evaluateDebtTrapRisk({
      renewals: ticket.renewals,
      planDailyAmount: activePlan.dailyAmount,
      dailyIncome: ticket.dailyIncome,
      daysLeft: ticket.daysLeft,
      fundedPct: progress.fundedPct,
      redeemCost: costs.redeemToday,
      aiValueHigh: ticket.aiValueHigh,
      workCritical: ticket.workCritical,
    });
    const branch = getBranchById(selectedBranchId);

    const base: LhuiChatContext = {
      lang,
      screen: currentScreen,
      ticket: {
        itemType: ticket.itemName,
        principal: ticket.principal,
        monthlyRate: ticket.monthlyRate,
        pawnDate: "2026-09-20",
        renewalsDone: ticket.renewals,
        deadline: ticket.dueDateLabel,
      },
      trueCost: {
        redeemToday: costs.redeemToday,
        redeemAtDeadline: costs.redeemLastDay,
        renewToday: costs.renewToday,
        trapAfter3Renewals:
          costs.renewalTrapSteps[2]?.cumulativeFees ?? costs.renewToday * 3,
      },
      plan: {
        name:
          activePlan.id === "light"
            ? "Light"
            : activePlan.id === "fast"
              ? "Fast"
              : "Balanced",
        amountPerPeriod: activePlan.dailyAmount,
        period: "day",
        shareOfIncome: activePlan.incomePct,
      },
      risk: {
        level: risk.overallLevel,
        firedRules: risk.alerts.map((a) => a.code),
      },
      value: {
        low: ticket.aiValueLow,
        high: ticket.aiValueHigh,
      },
      branch: {
        name: branch.name,
        distanceKm: null,
        openNow: isOpenNow(branch),
      },
      points: {
        balance: pointsBalance,
        estimatedInterestOffset: costs.pointsDiscount,
        isDemo: true,
      },
    };

    return {
      ...base,
      ...contextOverride,
      lang,
      screen: contextOverride?.screen ?? base.screen,
    };
  }, [lang, currentScreen, pointsBalance, selectedBranchId, contextOverride]);

  const quickReplies = useMemo(
    () => getQuickReplies(lhuiContext.screen, lang, mode),
    [lhuiContext.screen, lang, mode]
  );

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const speakText = (text: string) => {
    void speakWithElevenLabsOrFallback(text, lang);
  };

  const handleAction = (action: LhuiChatAction) => {
    if (action.type === "prefill_question") {
      setInput(action.question);
      return;
    }
    const routeMap: Record<typeof action.screen, string> = {
      "true-cost": "/app?view=truecost",
      plan: "/app?view=plan",
      branches: "/branches",
      "branch-pass": "/app?view=pass",
      settings: "/settings",
    };
    const target = routeMap[action.screen];
    router.push(target);
    // If /app is already open with the same ?view=, the URL doesn't change, so
    // also tell the mounted customer screen to switch views directly.
    const viewMatch = target.match(/^\/app\?view=(\w+)/);
    if (viewMatch) {
      window.dispatchEvent(
        new CustomEvent("lhui:open-view", { detail: viewMatch[1] })
      );
    }
    onClose?.();
  };

  const handleOfflineAnswer = () => {
    if (!pendingVerifyText) return;
    const fallback = runLhuiChatFallback(pendingVerifyText, lhuiContext, mode);
    setMessages((prev) =>
      [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant" as const,
          text: fallback.reply,
          actions: fallback.actions,
        },
      ].slice(-MAX_MESSAGES)
    );
    setPendingVerifyText(null);
  };
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ["image/jpeg", "image/png", "image/webp"] as const;
    if (!allowed.includes(file.type as (typeof allowed)[number])) {
      setUploadError("JPEG, PNG, o WebP na larawan lang ang puwedeng i-upload.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError("Masyadong malaki ang file (max 5 MB).");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      const commaIdx = dataUrl.indexOf(",");
      if (commaIdx === -1) return;
      const base64 = dataUrl.slice(commaIdx + 1);
      setPendingImage({
        mimeType: file.type as PendingImage["mimeType"],
        base64,
        previewUrl: dataUrl,
        fileName: file.name,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const sendMessage = useCallback(
    async (rawText: string, opts?: { retry?: boolean }) => {
      const imageToSend = opts?.retry ? null : pendingImage;
      const trimmed = (
        rawText.trim() ||
        (imageToSend ? "Paki-estimate ang halaga ng item sa larawan na ito." : "")
      ).slice(0, 500);
      if ((!trimmed && !imageToSend) || loading) return;

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        text: trimmed,
        imagePreview: imageToSend?.previewUrl,
      };
      if (!opts?.retry) {
        setMessages((prev) => [...prev, userMsg].slice(-MAX_MESSAGES));
      }
      setPendingVerifyText(null);
      setInput("");
      setPendingImage(null);
      setUploadError(null);
      setLoading(true);

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);

      try {
        const res = await fetch(apiUrl("/api/lhui"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "chat",
            mode,
            message: trimmed,
            lhuiContext,
            ...(imageToSend
              ? {
                  image: {
                    mimeType: imageToSend.mimeType,
                    base64: imageToSend.base64,
                    fileName: imageToSend.fileName,
                  },
                }
              : {}),
          }),
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (res.status === 403 && !imageToSend) {
          const err = (await res.json().catch(() => ({}))) as { code?: string };
          if (err.code === "TURNSTILE_REQUIRED") {
            // Ask for the human check, then retry this question with Gemini.
            setPendingVerifyText(trimmed);
            return;
          }
        }
        if (!res.ok) {
          throw new Error("Fallback");
        }

        const json = (await res.json()) as {
          reply?: string;
          actions?: LhuiChatAction[];
        };

        const fallback = imageToSend
          ? runLhuiImageEstimateFallback(
              imageToSend.fileName,
              trimmed,
              lhuiContext
            )
          : runLhuiChatFallback(trimmed, lhuiContext, mode);

        const replyText = json.reply?.trim() || fallback.reply;
        const replyActions = Array.isArray(json.actions) ? json.actions : [];

        setMessages((prev) =>
          [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: "assistant" as const,
              text: replyText,
              actions: replyActions,
            },
          ].slice(-MAX_MESSAGES)
        );
      } catch {
        clearTimeout(timer);
        const fallback = imageToSend
          ? runLhuiImageEstimateFallback(
              imageToSend.fileName,
              trimmed,
              lhuiContext
            )
          : runLhuiChatFallback(trimmed, lhuiContext, mode);
        setMessages((prev) =>
          [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: "assistant" as const,
              text: fallback.reply,
              actions: fallback.actions,
            },
          ].slice(-MAX_MESSAGES)
        );
      } finally {
        setLoading(false);
      }
    },
    [loading, mode, lhuiContext, pendingImage]
  );

  return (
    <div
      className={
        embedded
          ? "flex flex-col rounded-2xl border border-slate-200 bg-white"
          : "flex h-full flex-col bg-white"
      }
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-3.5 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <LhuiMascotFace size={36} className="animate-lhui-bob" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">
              {mode === "staff" ? "Lhui Teller Copilot" : "Tanungin si Lhui"}
            </p>
            <p className="truncate text-[11px] text-slate-500">
              {mode === "staff"
                ? "Short scripts you can read aloud"
                : "Estimate lang. Pawn ticket ang opisyal."}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setShowHistory((p) => !p)}
            aria-label="Previous chats"
            title="Previous chats"
            className={`relative flex h-9 w-9 items-center justify-center rounded-xl transition ${
              showHistory
                ? "bg-blue-50 text-[#0B5ED7]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <History className="h-4 w-4" />
            {historyThreads.length > 0 && (
              <span className="absolute right-1 top-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[#0B5ED7] px-0.5 text-[9px] font-bold text-white">
                {historyThreads.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={handleNewChat}
            aria-label="New chat"
            title="New chat"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
          >
            <SquarePen className="h-4 w-4" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Isara ang chat"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      {/* Previous Chats Panel OR Active Messages Area */}
      {showHistory ? (
        <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Previous Chats ({historyThreads.length})
            </p>
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1 rounded-full bg-[#0B5ED7] px-3 py-1 text-xs font-semibold text-white hover:bg-[#003876]"
            >
              <SquarePen className="h-3 w-3" />
              <span>New Chat</span>
            </button>
          </div>

          {historyThreads.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-500">
              Wala pang nakaraang chat. Pindutin ang New Chat kapag tapos na sa
              usapan para ma-save ito rito.
            </div>
          ) : (
            <div className="space-y-2">
              {historyThreads.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => handleOpenThread(thread)}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-left shadow-xs transition hover:border-[#0B5ED7] hover:bg-blue-50/40"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {thread.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {thread.messages.length} messages • {thread.updatedAt}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
      <div
        ref={listRef}
        className={`flex-1 space-y-3 overflow-y-auto px-4 py-4 ${
          embedded ? "max-h-[340px] min-h-[200px]" : ""
        }`}
      >
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center py-2 text-center">
            <AnimatedLhuiMascot
              size="chat"
              message={mode === "staff" ? "Handa na!" : "Kumusta!"}
            />
            <div className="mt-1 rounded-2xl bg-slate-50 px-4 py-3 text-left text-sm leading-relaxed text-slate-700 ring-1 ring-slate-200/70">
              {mode === "staff"
                ? "Pumili ng tanong sa ibaba o mag-type para makakuha ng maikling script na puwedeng basahin sa customer."
                : "Kumusta. Puwede mo akong tanungin tungkol sa True Cost, plano ayon sa kita, o kung ano ang dadalhin sa branch."}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === "user" ? "items-end" : "items-start"
            }`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === "user"
                  ? "bg-[#0B5ED7] text-white"
                  : "bg-slate-100 text-slate-900"
              }`}
            >
              {msg.imagePreview && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={msg.imagePreview}
                  alt="Uploaded item"
                  className="mb-2 max-h-40 w-full rounded-xl object-cover"
                />
              )}
              <p>{msg.text}</p>
            </div>

            {msg.role === "assistant" && (
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {msg.actions?.map((act, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleAction(act)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#0B5ED7] bg-blue-50 px-3 text-xs font-semibold text-[#003876] hover:bg-blue-100"
                  >
                    <span>{act.label}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ))}
                {voiceEnabled && speechSupported && (
                  <button
                    type="button"
                    onClick={() => speakText(msg.text)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Pakinggan</span>
                  </button>
                )}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="inline-flex items-center gap-2 rounded-2xl bg-slate-100 px-3.5 py-2.5 text-xs font-medium text-slate-600">
            <LhuiMascotFace size={24} className="animate-lhui-bob" />
            <span>Nag-iisip si Lhui...</span>
          </div>
        )}
      </div>
      )}

      {/* Contextual Quick Reply Chips */}
      <div className="flex shrink-0 flex-wrap gap-1.5 border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
        {quickReplies.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => void sendMessage(q)}
            className="min-h-[36px] rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-[#003876] hover:bg-blue-50 disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Pending Image Preview / Error */}
      {(pendingImage || uploadError || pendingVerifyText) && (
        <div className="shrink-0 border-t border-slate-100 bg-slate-50 px-4 py-2">
          {pendingVerifyText && (
            <div className="space-y-1.5">
              <TurnstileGate
                label="I-verify para sumagot si Lhui gamit ang AI"
                onVerified={() =>
                  void sendMessage(pendingVerifyText, { retry: true })
                }
              />
              <button
                type="button"
                onClick={handleOfflineAnswer}
                className="text-[11px] font-semibold text-[#0B5ED7] hover:underline"
              >
                Gamitin na lang ang offline na sagot
              </button>
            </div>
          )}
          {uploadError && (
            <p className="text-xs font-medium text-red-600">{uploadError}</p>
          )}
          {pendingImage && (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pendingImage.previewUrl}
                  alt={pendingImage.fileName}
                  className="h-11 w-11 shrink-0 rounded-lg object-cover ring-1 ring-slate-200"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-800">
                    {pendingImage.fileName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Ready to estimate item value
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingImage(null)}
                aria-label="Remove photo"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Input Form with Photo Upload */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="flex shrink-0 items-center gap-2 border-t border-slate-200 bg-white px-4 py-3"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileSelect}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={loading}
          aria-label="Upload item photo"
          title="Upload item photo for AI estimate"
          className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 disabled:opacity-50"
        >
          <ImagePlus className="h-5 w-5" />
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={500}
          placeholder={
            pendingImage
              ? "Add note or tap Send..."
              : mode === "staff"
                ? "Magtanong ng script..."
                : "Magtanong kay Lhui..."
          }
          className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-[#0B5ED7] focus:bg-white"
        />
        <button
          type="submit"
          disabled={loading || (!input.trim() && !pendingImage)}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-[#0B5ED7] px-3.5 text-sm font-semibold text-white hover:bg-[#003876] disabled:bg-slate-300"
        >
          <Send className="h-4 w-4" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}

function LhuiChatDockInner() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const touchStartY = useRef<number | null>(null);

  // Hide floating customer chat on the onboarding landing page (/),
  // staff console (/branch has its own staff copilot), and NFC card PIN pad (/card/*).
  if (
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/terms" ||
    pathname === "/privacy" ||
    (pathname.startsWith("/branch") && !pathname.startsWith("/branches")) ||
    pathname.startsWith("/card")
  ) {
    return null;
  }

  const bottomOffsetClass = pathname.startsWith("/app")
    ? "bottom-[82px]"
    : "bottom-4";

  return (
    <>
      {!open && (
        <div className={`pointer-events-none fixed inset-x-0 ${bottomOffsetClass} z-40`}>
          <div className="mx-auto flex w-full max-w-[390px] justify-end px-4">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Tanungin si Lhui"
              title="Tanungin si Lhui"
              className="pointer-events-auto inline-flex h-[54px] w-[54px] items-center justify-center rounded-full bg-white p-0.5 shadow-[0_10px_24px_-4px_rgba(11,61,117,0.42)] ring-2 ring-[#0B3D75] transition hover:scale-105 active:scale-95"
            >
              <LhuiMascotFace size={48} className="animate-lhui-bob ring-0" />
            </button>
          </div>
        </div>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tanungin si Lhui"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45"
        >
          <div
            onTouchStart={(e) => {
              touchStartY.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartY.current === null) return;
              const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
              if (endY - touchStartY.current > 90) {
                setOpen(false);
              }
              touchStartY.current = null;
            }}
            className="flex h-[90vh] w-full max-w-[390px] flex-col overflow-hidden rounded-t-[24px] bg-white shadow-2xl sm:h-[640px]"
          >
            <div className="flex shrink-0 justify-center pt-2">
              <div className="h-1.5 w-12 rounded-full bg-slate-300" />
            </div>
            <div className="min-h-0 flex-1">
              <LhuiChatPanel mode="customer" onClose={() => setOpen(false)} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function LhuiChatDock() {
  return (
    <Suspense fallback={null}>
      <LhuiChatDockInner />
    </Suspense>
  );
}
