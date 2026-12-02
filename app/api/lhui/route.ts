import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { calculatePawnCosts } from "@/lib/cost";
import {
  LHUI_BASE_SYSTEM_PROMPT,
  runLhuiLocalFallback,
  type LhuiAction,
  type LhuiContext,
} from "@/lib/lhuiFallback";

const GEMINI_TIMEOUT_MS = 8000;

export async function POST(request: Request) {
  let body: { action?: LhuiAction; context?: LhuiContext };
  try {
    body = (await request.json()) as {
      action?: LhuiAction;
      context?: LhuiContext;
    };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400 }
    );
  }

  const action: LhuiAction = body.action ?? "talking_points";
  const context: LhuiContext = body.context ?? {
    locale: "tl",
    itemName: "Samsung Galaxy A54",
    principal: 5000,
    monthlyRate: 0.04,
    renewals: 2,
    daysLeft: 18,
    points24k: 420,
    savedAmount: 1500,
    workCritical: true,
    aiValueLow: 7200,
    aiValueHigh: 8500,
  };

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({
      source: "local-fallback",
      data: runLhuiLocalFallback(action, context),
    });
  }

  const costs = calculatePawnCosts({
    principal: context.principal,
    monthlyRate: context.monthlyRate,
    renewals: context.renewals,
    daysLeft: context.daysLeft,
    points24k: context.points24k,
    applyPointsDiscount: true,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const ai = new GoogleGenAI({ apiKey });

    const taskInstruction =
      action === "value_range"
        ? `Return JSON ONLY: { "rationale": "<1 concise sentence in ${context.locale} using ONLY provided numbers>" }.`
        : action === "talking_points"
          ? `Return JSON ONLY: { "talkingPoints": ["<point 1>", "<point 2>", "<point 3>"] } — 3 warm, practical teller scripts in ${context.locale} using ONLY provided numbers.`
          : `Answer the staff question "${context.question ?? "Bakit ganito kalaki ang babayaran niya?"}" in ${context.locale} under 75 words using ONLY provided numbers. Return JSON ONLY: { "answer": "<text>" }.`;

    const prompt = `${LHUI_BASE_SYSTEM_PROMPT}\n\nJSON Context (authoritative numbers from lib/cost.ts):\n${JSON.stringify(
      {
        locale: context.locale,
        itemName: context.itemName,
        workCritical: context.workCritical,
        aiValueLow: context.aiValueLow,
        aiValueHigh: context.aiValueHigh,
        savedAmount: context.savedAmount,
        renewals: context.renewals,
        daysLeft: context.daysLeft,
        costs,
      }
    )}\n\nTask: ${taskInstruction}`;

    const responsePromise = ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.3,
      },
    });

    const raceResult = await Promise.race([
      responsePromise,
      new Promise<never>((_, reject) => {
        controller.signal.addEventListener("abort", () =>
          reject(new Error("Gemini timeout (>8s)"))
        );
      }),
    ]);

    clearTimeout(timer);

    const rawText = raceResult.text?.trim();
    if (!rawText) {
      throw new Error("Empty Gemini response");
    }

    const parsed = JSON.parse(rawText) as {
      rationale?: string;
      talkingPoints?: string[];
      answer?: string;
    };

    const fallback = runLhuiLocalFallback(action, context);

    if (action === "value_range" && parsed.rationale && fallback.valueRange) {
      return NextResponse.json({
        source: "gemini",
        data: {
          ...fallback,
          valueRange: {
            ...fallback.valueRange,
            rationale: parsed.rationale,
          },
        },
      });
    }

    if (
      action === "talking_points" &&
      Array.isArray(parsed.talkingPoints) &&
      parsed.talkingPoints.length >= 3
    ) {
      return NextResponse.json({
        source: "gemini",
        data: {
          talkingPoints: parsed.talkingPoints.slice(0, 3),
          disclaimer: costs.disclaimer,
        },
      });
    }

    if (action === "teller_assist" && parsed.answer) {
      return NextResponse.json({
        source: "gemini",
        data: {
          answer: parsed.answer,
          disclaimer: costs.disclaimer,
        },
      });
    }

    return NextResponse.json({
      source: "local-fallback",
      data: fallback,
    });
  } catch {
    clearTimeout(timer);
    return NextResponse.json({
      source: "local-fallback",
      data: runLhuiLocalFallback(action, context),
    });
  }
}
