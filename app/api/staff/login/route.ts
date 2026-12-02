import { NextResponse } from "next/server";
import { z } from "zod";
import {
  STAFF_COOKIE_NAME,
  attachSignedCookie,
  checkRateLimit,
  getClientIp,
  hasValidStaffCookie,
  hasValidTurnstileCookie,
  rateLimitExceededResponse,
  signSessionToken,
  turnstileRequiredResponse,
} from "@/lib/security";

const StaffLoginSchema = z
  .object({
    pin: z.string().min(4).max(12),
  })
  .strict();

export async function GET(request: Request) {
  return NextResponse.json({
    authenticated: hasValidStaffCookie(request),
    turnstileVerified: hasValidTurnstileCookie(request),
  });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip, "staff-login", 20, 60_000);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSec);
  }

  if (!hasValidTurnstileCookie(request)) {
    return turnstileRequiredResponse();
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = StaffLoginSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid staff PIN" }, { status: 400 });
  }

  const expectedPin = process.env.STAFF_PIN?.trim() || "2424";
  if (parsed.data.pin !== expectedPin) {
    return NextResponse.json(
      { error: "Maling Staff PIN. Demo PIN: 2424" },
      { status: 401 }
    );
  }

  const res = NextResponse.json({ authenticated: true });
  return attachSignedCookie(
    res,
    STAFF_COOKIE_NAME,
    signSessionToken("staff")
  );
}
