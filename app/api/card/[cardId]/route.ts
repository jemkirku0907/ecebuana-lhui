import { NextResponse } from "next/server";
import { getCardState, saveCardState } from "@/lib/store";
import { INITIAL_CARD_STATE } from "@/lib/demoData";

export async function GET(
  _request: Request,
  context: { params: Promise<{ cardId: string }> }
) {
  const { cardId } = await context.params;
  const card = await getCardState(cardId);
  return NextResponse.json({ card });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ cardId: string }> }
) {
  const { cardId } = await context.params;
  const current = await getCardState(cardId);

  let body: {
    action?: "award_points" | "call_queue" | "reset";
    pointsDelta?: number;
    counterLabel?: string;
    note?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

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
          title: `Queue ${current.queueNumber} Called — ${counter}`,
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
