import { NextResponse } from "next/server";
import { z } from "zod";
import { getCardState, getPassState, savePassState } from "@/lib/store";
import { MARITES_TICKET } from "@/lib/demoData";
import {
  checkRateLimit,
  getClientIp,
  hasValidTurnstileCookie,
  rateLimitExceededResponse,
  turnstileRequiredResponse,
} from "@/lib/security";

const PassUpdateSchema = z
  .object({
    reset: z.boolean().optional(),
    passCode: z.string().max(32).optional(),
    cardId: z.string().max(32).optional(),
    customerName: z.string().max(120).optional(),
    itemName: z.string().max(120).optional(),
    itemCategory: z.string().max(120).optional(),
    principal: z.number().min(0).max(5_000_000).optional(),
    monthlyRate: z.number().min(0).max(0.25).optional(),
    renewals: z.number().int().min(0).max(50).optional(),
    daysLeft: z.number().int().min(0).max(365).optional(),
    dueDateLabel: z.string().max(40).optional(),
    workCritical: z.boolean().optional(),
    weeklyIncomeAtRisk: z.number().min(0).max(5_000_000).optional(),
    dailyIncome: z.number().min(0).max(5_000_000).optional(),
    aiValueLow: z.number().min(0).max(10_000_000).optional(),
    aiValueHigh: z.number().min(0).max(10_000_000).optional(),
    aiConfidence: z.enum(["High", "Medium"]).optional(),
    savedAmount: z.number().min(0).max(5_000_000).optional(),
    selectedPlan: z.enum(["light", "balanced", "fast"]).optional(),
    branchName: z.string().max(140).optional(),
    slotTime: z.string().max(40).optional(),
    queueNumber: z.string().max(24).optional(),
    microSavingsEnrolled: z.boolean().optional(),
    id: z.string().max(64).optional(),
    pawnDate: z.string().max(40).optional(),
    graceEndLabel: z.string().max(40).optional(),
    status: z.enum(["active", "redeemed"]).optional(),
    verifiedTicket: z.boolean().optional(),
    skippedDays: z.number().int().min(0).max(365).optional(),
    customContribution: z.number().min(0).max(1_000_000).optional(),
    contributionCadence: z.enum(["daily", "weekly"]).optional(),
  })
  .strict();

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip, "pass-read", 40, 60_000);
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSec);

  const { code } = await context.params;
  const pass = await getPassState(code);
  if (!pass) {
    return NextResponse.json({ error: "Pass not found" }, { status: 404 });
  }
  const card = await getCardState(pass.cardId);
  return NextResponse.json({ pass, card });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip, "pass-write", 20, 60_000);
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSec);

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = PassUpdateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid pass payload" }, { status: 400 });
  }

  const { code } = await context.params;

  if (parsed.data.reset) {
    const reset = await savePassState({
      ...MARITES_TICKET,
      passCode: code.toUpperCase(),
    });
    return NextResponse.json({ pass: reset });
  }

  if (!hasValidTurnstileCookie(request)) {
    return turnstileRequiredResponse();
  }

  const existing = (await getPassState(code)) ?? {
    ...MARITES_TICKET,
    passCode: code.toUpperCase(),
  };

  const { reset: _ignore, ...updates } = parsed.data;
  void _ignore;

  const saved = await savePassState({
    ...existing,
    ...updates,
    passCode: code.toUpperCase(),
  });

  return NextResponse.json({ pass: saved });
}
