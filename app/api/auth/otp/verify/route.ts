import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizePhMobile } from "@/lib/auth";
import { verifyOtpChallenge } from "@/lib/smsOtp";
import {
  SMS_VERIFIED_COOKIE_NAME,
  attachSignedCookie,
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  signSessionToken,
} from "@/lib/security";

const VerifyOtpSchema = z
  .object({
    mobile: z.string().min(10).max(20),
    code: z.string().regex(/^\d{6}$/),
    purpose: z.enum(["signup", "login", "reset"]).default("signup"),
    challengeToken: z.string().min(20).max(512),
  })
  .strict();

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const ipLimit = checkRateLimit(ip, "otp-verify-ip", 12, 60_000);
  if (!ipLimit.allowed) {
    return rateLimitExceededResponse(ipLimit.retryAfterSec);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = VerifyOtpSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { verified: false, error: "Enter the 6-digit SMS verification code." },
      { status: 400 }
    );
  }

  const normalized = normalizePhMobile(parsed.data.mobile);
  if (!normalized) {
    return NextResponse.json(
      { verified: false, error: "Invalid PH mobile number." },
      { status: 400 }
    );
  }

  const mobileLimit = checkRateLimit(
    normalized,
    "otp-verify-mobile",
    10,
    60_000
  );
  if (!mobileLimit.allowed) {
    return rateLimitExceededResponse(mobileLimit.retryAfterSec);
  }

  const result = await verifyOtpChallenge({
    mobile: normalized,
    code: parsed.data.code,
    purpose: parsed.data.purpose,
    challengeToken: parsed.data.challengeToken,
  });

  if (!result.verified) {
    const errorByReason: Record<typeof result.reason, string> = {
      invalid_format: "Enter the 6-digit SMS verification code.",
      invalid_token: "Verification session expired. Request a new SMS code.",
      expired: "This SMS code has expired. Tap Resend SMS for a new code.",
      already_used: "This SMS code was already used. Request a new code.",
      too_many_attempts:
        "Too many wrong attempts. Request a new SMS code to try again.",
      wrong_code:
        typeof result.attemptsLeft === "number"
          ? `Wrong SMS code. ${result.attemptsLeft} ${result.attemptsLeft === 1 ? "try" : "tries"} left.`
          : "Wrong SMS code. Please check and try again.",
    };

    return NextResponse.json(
      {
        verified: false,
        reason: result.reason,
        attemptsLeft: result.attemptsLeft,
        error: errorByReason[result.reason],
      },
      { status: 400 }
    );
  }

  const res = NextResponse.json({
    verified: true,
    verifiedAt: result.verifiedAt,
  });
  return attachSignedCookie(
    res,
    SMS_VERIFIED_COOKIE_NAME,
    signSessionToken("sms")
  );
}
