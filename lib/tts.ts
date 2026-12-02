import { apiUrl } from "./basePath";
import type { SupportedLocale } from "./demoData";

let activeAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;

export function stopActiveSpeech(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export async function speakWithElevenLabsOrFallback(
  text: string,
  lang: SupportedLocale,
  onDone?: () => void
): Promise<void> {
  stopActiveSpeech();

  const cleanText = text.trim().slice(0, 500);
  if (!cleanText) {
    onDone?.();
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(apiUrl("/api/tts"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: cleanText, lang }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok && res.headers.get("content-type")?.includes("audio/")) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      activeObjectUrl = url;
      const audio = new Audio(url);
      activeAudio = audio;
      audio.onended = () => {
        stopActiveSpeech();
        onDone?.();
      };
      audio.onerror = () => {
        stopActiveSpeech();
        fallbackBrowserSpeech(cleanText, lang, onDone);
      };
      await audio.play();
      return;
    }
  } catch {
    clearTimeout(timer);
  }

  fallbackBrowserSpeech(cleanText, lang, onDone);
}

function fallbackBrowserSpeech(
  text: string,
  lang: SupportedLocale,
  onDone?: () => void
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onDone?.();
    return;
  }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === "en" ? "en-PH" : "fil-PH";
  u.rate = 0.96;
  u.onend = () => onDone?.();
  u.onerror = () => onDone?.();
  window.speechSynthesis.speak(u);
}
