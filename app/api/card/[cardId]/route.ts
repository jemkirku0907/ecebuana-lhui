import { NextResponse } from "next/server";
import { z } from "zod";
import { getCardState, saveCardState } from "@/lib/store";
import { INITIAL_CARD_STATE } from "@/lib/demoData";
import {
  checkRateLimit,
  getClientIp,
  hasValidStaffCookie,
  rateLimitExceededResponse,
} from "@/lib/security";

const ALLOWED_CARD_IDS = new Set(["24K-8841", "24K-3319", "24K-7102"]);

const CardActionSchema = z
  .object({
    action: z.enum(["award_points", "call_queue", "reset"]),
    pointsDelta: z.number().int().min(-1000).max(1000).optional(),
    counterLabel: z.string().max(40).optional(),
    note: z.string().max(160).optional(),
  })
  .strict();

export async function GET(
  request: Request,
  context: { params: Promise<{ cardId: string }> }
) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip, "card-read", 60, 60_000);
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSec);

  const { cardId } = await context.params;
  if (!ALLOWED_CARD_IDS.has(cardId)) {
    return NextResponse.json({ error: "Card not found" }, { status: 404 });
  }
  const card = await getCardState(cardId);
  return NextResponse.json({ card });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ cardId: string }> }
) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip, "card-write", 20, 60_000);
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSec);

  // Staff-only actions (award_points, call_queue, reset) require a signed staff session cookie.
  if (!hasValidStaffCookie(request)) {
    return NextResponse.json(
      {
        error: "Staff authentication required to modify card points or queue.",
        code: "STAFF_AUTH_REQUIRED",
      },
      { status: 401 }
    );
  }

  const { cardId } = await context.params;
  if (!ALLOWED_CARD_IDS.has(cardId)) {
    return NextResponse.json({ error: "Card not found" }, { status: 404 });
  }
  const current = await getCardState(cardId);

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = CardActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid card action payload" },
      { status: 400 }
    );
  }

  const body = parsed.data;

  if (body.action === "reset") {
    const resetCard = await saveCardState({
      ...INITIAL_CARD_STATE,
      cardId: current.cardId,
    });
    return NextResponse.json({ card: resetCard });
  }

  if (body.action === "award_points") {
    const delta = Number(body.pointsDelta ?? 50);
    const updated = await saveCardState({
      ...current,
      points: Math.max(0, current.points + delta),
      recentActivity: [
        {
          id: `act-${Date.now()}`,
          title: body.note ?? "Branch Teller Good-Payer Reward (Demo)",
          date: "Today",
          pointsDelta: delta,
          type: "earn",
        },
        ...current.recentActivity.slice(0, 5),
      ],
    });
    return NextResponse.json({ card: updated });
  }

  if (body.action === "call_queue") {
    const counter = body.counterLabel ?? "Counter 2";
    const updated = await saveCardState({
      ...current,
      queueStatus: "serving",
      counterLabel: counter,
      estimatedWaitMins: 0,
      recentActivity: [
        {
          id: `act-${Date.now()}`,
          title: `Queue ${current.queueNumber} Called (${counter})`,
          date: "Just now",
          pointsDelta: 0,
          type: "queue",
        },
        ...current.recentActivity.slice(0, 5),
      ],
    });
    return NextResponse.json({ card: updated });
  }

  return NextResponse.json({ card: current });
}
