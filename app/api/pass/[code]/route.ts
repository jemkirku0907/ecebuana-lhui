import { NextResponse } from "next/server";
import { getCardState, getPassState, savePassState } from "@/lib/store";
import { MARITES_TICKET, type PawnTicketDemo } from "@/lib/demoData";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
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
  const { code } = await context.params;
  let body: Partial<PawnTicketDemo> & { reset?: boolean };
  try {
    body = (await request.json()) as Partial<PawnTicketDemo> & {
      reset?: boolean;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (body.reset) {
    const reset = await savePassState({
      ...MARITES_TICKET,
      passCode: code.toUpperCase(),
    });
    return NextResponse.json({ pass: reset });
  }

  const existing = (await getPassState(code)) ?? {
    ...MARITES_TICKET,
    passCode: code.toUpperCase(),
  };

  const saved = await savePassState({
    ...existing,
    ...body,
    passCode: code.toUpperCase(),
  });

  return NextResponse.json({ pass: saved });
}
