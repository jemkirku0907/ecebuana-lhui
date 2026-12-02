import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

export const TURNSTILE_COOKIE_NAME = "lhui_ts_verified";
export const STAFF_COOKIE_NAME = "lhui_staff_session";
export const SMS_VERIFIED_COOKIE_NAME = "lhui_sms_verified";
const COOKIE_TTL_SECONDS = 15 * 60; // 15 minutes

// Cloudflare published always-passes test secret for local dev/demo siteverify ONLY
export const CLOUDFLARE_TEST_SECRET_KEY =
  "1x0000000000000000000000000000000AA";

declare global {
  var __LHUI_EPHEMERAL_SIGNING_SECRET__: string | undefined;
}

function getSigningSecret(): string {
  const cookieSecret = process.env.TURNSTILE_COOKIE_SECRET?.trim();
  if (cookieSecret && cookieSecret !== "change-me-in-production") {
    return cookieSecret;
  }

  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (turnstileSecret && turnstileSecret !== CLOUDFLARE_TEST_SECRET_KEY) {
    return turnstileSecret;
  }

  // Never fall back to a publicly known test key for HMAC cookie signing.
  if (!globalThis.__LHUI_EPHEMERAL_SIGNING_SECRET__) {
    globalThis.__LHUI_EPHEMERAL_SIGNING_SECRET__ = randomBytes(32).toString("hex");
  }
  return globalThis.__LHUI_EPHEMERAL_SIGNING_SECRET__;
}

export function isTurnstileBypassed(): boolean {
  return process.env.TURNSTILE_BYPASS === "true";
}

export type SessionScope = "turnstile" | "staff" | "sms";

export function signHmacHex(data: string): string {
  return createHmac("sha256", getSigningSecret()).update(data).digest("hex");
}

export function verifyHmacHex(data: string, sig: string): boolean {
  if (!sig) return false;
  const expectedSig = signHmacHex(data);
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function signSessionToken(scope: SessionScope): string {
  const exp = Math.floor(Date.now() / 1000) + COOKIE_TTL_SECONDS;
  const payload = `${scope}.${exp}`;
  const sig = signHmacHex(payload);
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined,
  expectedScope: SessionScope
): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [scope, expStr, sig] = parts;
  if (scope !== expectedScope) return false;

  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }

  return verifyHmacHex(`${scope}.${expStr}`, sig);
}

function parseCookieHeader(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    out[key] = val;
  }
  return out;
}

export function hasValidTurnstileCookie(request: Request): boolean {
  if (isTurnstileBypassed()) return true;
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  return verifySessionToken(cookies[TURNSTILE_COOKIE_NAME], "turnstile");
}

export function hasValidStaffCookie(request: Request): boolean {
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  return verifySessionToken(cookies[STAFF_COOKIE_NAME], "staff");
}

export function attachSignedCookie(
  res: NextResponse,
  name: string,
  value: string
): NextResponse {
  res.cookies.set(name, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_TTL_SECONDS,
  });
  return res;
}

export function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "127.0.0.1";
}

// In-memory sliding-window IP rate limiter (default: 20 req / 60s)
interface RateBucket {
  count: number;
  resetAt: number;
}

declare global {
  var __LHUI_RATE_LIMITS__: Map<string, RateBucket> | undefined;
}

const rateBuckets = globalThis.__LHUI_RATE_LIMITS__ ?? new Map<string, RateBucket>();
globalThis.__LHUI_RATE_LIMITS__ = rateBuckets;

export function checkRateLimit(
  ip: string,
  bucketName: string,
  limit = 20,
  windowMs = 60_000,
  now = Date.now()
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const key = `${bucketName}:${ip}`;
  const current = rateBuckets.get(key);

  if (!current || now >= current.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: limit - 1,
      retryAfterSec: Math.ceil(windowMs / 1000),
    };
  }

  if (current.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - current.count),
    retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
  };
}

export function resetRateLimitsForTest(): void {
  rateBuckets.clear();
}

export function rateLimitExceededResponse(retryAfterSec: number): NextResponse {
  return NextResponse.json(
    {
      error:
        "Masyadong maraming request ngayon. Maghintay muna ng ilang segundo bago subukan ulit.",
      retryAfterSec,
    },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSec) },
    }
  );
}

export function turnstileRequiredResponse(): NextResponse {
  return NextResponse.json(
    {
      error: "Kailangan muna ng human verification bago magpatuloy.",
      code: "TURNSTILE_REQUIRED",
    },
    { status: 403 }
  );
}
