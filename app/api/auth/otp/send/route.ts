import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizePhMobile } from "@/lib/auth";
import { sendSmsOtp } from "@/lib/smsOtp";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/security";

const SendOtpSchema = z
  .object({
    mobile: z.string().min(10).max(20),
    purpose: z.enum(["signup", "login", "reset"]).default("signup"),
  })
  .strict();

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const ipLimit = checkRateLimit(ip, "otp-send-ip", 6, 60_000);
  if (!ipLimit.allowed) {
    return rateLimitExceededResponse(ipLimit.retryAfterSec);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = SendOtpSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid PH mobile number (09XX XXX XXXX)." },
      { status: 400 }
    );
  }

  const normalized = normalizePhMobile(parsed.data.mobile);
  if (!normalized) {
    return NextResponse.json(
      { error: "Enter a valid PH mobile number (09XX XXX XXXX)." },
      { status: 400 }
    );
  }

  const mobileLimit = checkRateLimit(normalized, "otp-send-mobile", 3, 60_000);
  if (!mobileLimit.allowed) {
    return rateLimitExceededResponse(mobileLimit.retryAfterSec);
  }

  const result = await sendSmsOtp(normalized, parsed.data.purpose);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status }
    );
  }

  return NextResponse.json({
    ok: true,
    mode: result.mode,
    provider: result.provider,
    challengeToken: result.challengeToken,
    maskedMobile: result.maskedMobile,
    expiresInSec: result.expiresInSec,
    ...(result.demoCode ? { demoCode: result.demoCode } : {}),
    ...(result.fallbackNotice ? { fallbackNotice: result.fallbackNotice } : {}),
  });
}
