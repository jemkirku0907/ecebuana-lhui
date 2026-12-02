import { NextResponse } from "next/server";
import { z } from "zod";
import {
  CLOUDFLARE_TEST_SECRET_KEY,
  TURNSTILE_COOKIE_NAME,
  attachSignedCookie,
  checkRateLimit,
  getClientIp,
  isTurnstileBypassed,
  rateLimitExceededResponse,
  signSessionToken,
} from "@/lib/security";

const VerifySchema = z
  .object({
    token: z.string().min(1).max(2048),
  })
  .strict();

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip, "verify-turnstile", 20, 60_000);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSec);
  }

  if (isTurnstileBypassed()) {
    const res = NextResponse.json({ verified: true, mode: "bypass" });
    return attachSignedCookie(
      res,
      TURNSTILE_COOKIE_NAME,
      signSessionToken("turnstile")
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = VerifySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid verification token" },
      { status: 400 }
    );
  }

  const secret =
    process.env.TURNSTILE_SECRET_KEY?.trim() || CLOUDFLARE_TEST_SECRET_KEY;

  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", parsed.data.token);
    form.set("remoteip", ip);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);

    const verifyRes = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
        signal: controller.signal,
      }
    );
    clearTimeout(timer);

    const outcome = (await verifyRes.json()) as { success?: boolean };
    if (!outcome.success) {
      return NextResponse.json(
        { error: "Hindi na-verify ang Turnstile token. Subukan ulit." },
        { status: 403 }
      );
    }

    const res = NextResponse.json({ verified: true });
    return attachSignedCookie(
      res,
      TURNSTILE_COOKIE_NAME,
      signSessionToken("turnstile")
    );
  } catch {
    // Demo-day fail-open fallback only when Cloudflare is unreachable in non-production
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "[Turnstile] Cloudflare unreachable in demo/dev mode; failing open."
      );
      const res = NextResponse.json({ verified: true, mode: "demo-fallback" });
      return attachSignedCookie(
        res,
        TURNSTILE_COOKIE_NAME,
        signSessionToken("turnstile")
      );
    }

    return NextResponse.json(
      { error: "Verification service unavailable. Subukan ulit maya-maya." },
      { status: 503 }
    );
  }
}
