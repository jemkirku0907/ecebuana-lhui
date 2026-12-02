import {
  DEMO_PASS_DIRECTORY,
  INITIAL_CARD_STATE,
  type CardState,
  type PawnTicketDemo,
} from "./demoData";

declare global {
  var __LHUI_CARDS__: Map<string, CardState> | undefined;
  var __LHUI_PASSES__: Map<string, PawnTicketDemo> | undefined;
}

const memoryCards =
  globalThis.__LHUI_CARDS__ ??
  new Map<string, CardState>([[INITIAL_CARD_STATE.cardId, INITIAL_CARD_STATE]]);
globalThis.__LHUI_CARDS__ = memoryCards;

const memoryPasses =
  globalThis.__LHUI_PASSES__ ??
  new Map<string, PawnTicketDemo>(Object.entries(DEMO_PASS_DIRECTORY));
globalThis.__LHUI_PASSES__ = memoryPasses;

function hasUpstash(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

async function upstashGet<T>(key: string): Promise<T | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  try {
    const res = await fetch(`${url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: string | null };
    if (!json.result) return null;
    return JSON.parse(json.result) as T;
  } catch {
    return null;
  }
}

async function upstashSet<T>(key: string, value: T): Promise<void> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return;

  try {
    await fetch(`${url}/set/${encodeURIComponent(key)}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(JSON.stringify(value)),
    });
  } catch {
    // Non-fatal: in-memory fallback remains active
  }
}

export async function getCardState(cardId: string): Promise<CardState> {
  const normalized = cardId.toUpperCase();
  if (hasUpstash()) {
    const remote = await upstashGet<CardState>(`card:${normalized}`);
    if (remote) {
      memoryCards.set(normalized, remote);
      return remote;
    }
  }

  const existing = memoryCards.get(normalized);
  if (existing) return existing;

  const fallback: CardState = {
    ...INITIAL_CARD_STATE,
    cardId: normalized,
    maskedNumber: `•••• •••• ${normalized.slice(-4)}`,
  };
  memoryCards.set(normalized, fallback);
  return fallback;
}

export async function saveCardState(card: CardState): Promise<CardState> {
  const normalized = card.cardId.toUpperCase();
  const updated: CardState = {
    ...card,
    cardId: normalized,
    lastSyncedAt: new Date().toISOString(),
  };
  memoryCards.set(normalized, updated);
  if (hasUpstash()) {
    await upstashSet(`card:${normalized}`, updated);
  }
  return updated;
}

export async function getPassState(code: string): Promise<PawnTicketDemo | null> {
  const normalized = code.trim().toUpperCase();
  if (hasUpstash()) {
    const remote = await upstashGet<PawnTicketDemo>(`pass:${normalized}`);
    if (remote) {
      memoryPasses.set(normalized, remote);
      return remote;
    }
  }

  const existing = memoryPasses.get(normalized);
  if (existing) return existing;

  if (DEMO_PASS_DIRECTORY[normalized]) {
    const seeded = DEMO_PASS_DIRECTORY[normalized];
    memoryPasses.set(normalized, seeded);
    return seeded;
  }

  return null;
}

export async function savePassState(
  pass: PawnTicketDemo
): Promise<PawnTicketDemo> {
  const normalized = pass.passCode.trim().toUpperCase();
  const updated = { ...pass, passCode: normalized };
  memoryPasses.set(normalized, updated);
  if (hasUpstash()) {
    await upstashSet(`pass:${normalized}`, updated);
  }
  return updated;
}
