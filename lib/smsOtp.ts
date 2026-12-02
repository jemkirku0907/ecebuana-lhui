import { randomBytes, randomInt } from "node:crypto";
import {
  isValidOtpFormat,
  maskMobile,
  normalizePhMobile,
  toInternationalPhMobile,
} from "@/lib/auth";
import { signHmacHex, verifyHmacHex } from "@/lib/security";

export type OtpPurpose = "signup" | "login" | "reset";
export type OtpDeliveryMode = "sms" | "demo";
export type OtpProvider = "semaphore" | "twilio" | "demo";

export const OTP_TTL_SECONDS = 300; // 5 minutes
export const MAX_OTP_VERIFY_ATTEMPTS = 5;

interface OtpAttemptState {
  attempts: number;
  consumed: boolean;
  exp: number;
}

declare global {
  var __LHUI_OTP_STATES__: Map<string, OtpAttemptState> | undefined;
}

const otpStates =
  globalThis.__LHUI_OTP_STATES__ ?? new Map<string, OtpAttemptState>();
globalThis.__LHUI_OTP_STATES__ = otpStates;

function pruneExpiredOtpStates(nowSec: number): void {
  if (otpStates.size <= 500) return;
  for (const [key, state] of otpStates.entries()) {
    if (state.exp < nowSec) {
      otpStates.delete(key);
    }
  }
}

function hasUpstash(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

async function upstashReadOtpState(
  challengeId: string
): Promise<OtpAttemptState | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    const res = await fetch(
      `${url}/get/${encodeURIComponent(`otp:${challengeId}`)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: string | null };
    if (!json.result) return null;
    return JSON.parse(json.result) as OtpAttemptState;
  } catch {
    return null;
  }
}

async function upstashWriteOtpState(
  challengeId: string,
  state: OtpAttemptState
): Promise<void> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return;
  try {
    await fetch(
      `${url}/set/${encodeURIComponent(`otp:${challengeId}`)}?EX=${OTP_TTL_SECONDS + 60}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(JSON.stringify(state)),
      }
    );
  } catch {
    // Non-fatal: in-memory state still tracks attempts
  }
}

export interface CreatedOtpChallenge {
  challengeId: string;
  challengeToken: string;
  code: string;
  mobile: string;
  maskedMobile: string;
  expiresInSec: number;
}

/**
 * Generates a 6-digit OTP and an HMAC-signed challenge token.
 * The plaintext OTP is never stored inside the token; only its keyed HMAC digest is.
 */
export function createOtpChallenge(
  rawMobile: string,
  purpose: OtpPurpose,
  nowSec = Math.floor(Date.now() / 1000)
): CreatedOtpChallenge | null {
  const mobile = normalizePhMobile(rawMobile);
  if (!mobile) return null;

  pruneExpiredOtpStates(nowSec);

  const challengeId = randomBytes(12).toString("hex");
  const code = String(randomInt(100_000, 1_000_000));
  const exp = nowSec + OTP_TTL_SECONDS;
  const codeHash = signHmacHex(
    `otp-code:${challengeId}:${mobile}:${purpose}:${code}`
  );
  const payload = `${challengeId}.${mobile}.${purpose}.${exp}.${codeHash}`;
  const sig = signHmacHex(`otp-token:${payload}`);

  otpStates.set(challengeId, { attempts: 0, consumed: false, exp });

  return {
    challengeId,
    challengeToken: `${payload}.${sig}`,
    code,
    mobile,
    maskedMobile: maskMobile(mobile),
    expiresInSec: OTP_TTL_SECONDS,
  };
}

export type VerifyOtpResult =
  | { verified: true; verifiedAt: string }
  | {
      verified: false;
      reason:
        | "invalid_format"
        | "invalid_token"
        | "expired"
        | "already_used"
        | "too_many_attempts"
        | "wrong_code";
      attemptsLeft?: number;
    };

export async function verifyOtpChallenge(params: {
  mobile: string;
  code: string;
  purpose: OtpPurpose;
  challengeToken: string;
  nowSec?: number;
}): Promise<VerifyOtpResult> {
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  const mobile = normalizePhMobile(params.mobile);
  const code = params.code.trim();

  if (!mobile || !isValidOtpFormat(code)) {
    return { verified: false, reason: "invalid_format" };
  }

  const parts = params.challengeToken.split(".");
  if (parts.length !== 6) {
    return { verified: false, reason: "invalid_token" };
  }

  const [challengeId, tokenMobile, tokenPurpose, expStr, codeHash, sig] = parts;
  const payload = `${challengeId}.${tokenMobile}.${tokenPurpose}.${expStr}.${codeHash}`;

  if (!verifyHmacHex(`otp-token:${payload}`, sig)) {
    return { verified: false, reason: "invalid_token" };
  }

  if (tokenMobile !== mobile || tokenPurpose !== params.purpose) {
    return { verified: false, reason: "invalid_token" };
  }

  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < nowSec) {
    return { verified: false, reason: "expired" };
  }

  let state = otpStates.get(challengeId);
  if (!state && hasUpstash()) {
    state = (await upstashReadOtpState(challengeId)) ?? undefined;
  }
  if (!state) {
    state = { attempts: 0, consumed: false, exp };
  }

  if (state.consumed) {
    return { verified: false, reason: "already_used" };
  }

  if (state.attempts >= MAX_OTP_VERIFY_ATTEMPTS) {
    return { verified: false, reason: "too_many_attempts", attemptsLeft: 0 };
  }

  const matches = verifyHmacHex(
    `otp-code:${challengeId}:${mobile}:${params.purpose}:${code}`,
    codeHash
  );

  if (!matches) {
    const nextState: OtpAttemptState = {
      ...state,
      attempts: state.attempts + 1,
    };
    otpStates.set(challengeId, nextState);
    if (hasUpstash()) {
      await upstashWriteOtpState(challengeId, nextState);
    }
    const attemptsLeft = Math.max(
      0,
      MAX_OTP_VERIFY_ATTEMPTS - nextState.attempts
    );
    return {
      verified: false,
      reason: attemptsLeft === 0 ? "too_many_attempts" : "wrong_code",
      attemptsLeft,
    };
  }

  const consumedState: OtpAttemptState = {
    ...state,
    consumed: true,
  };
  otpStates.set(challengeId, consumedState);
  if (hasUpstash()) {
    await upstashWriteOtpState(challengeId, consumedState);
  }

  return { verified: true, verifiedAt: new Date(nowSec * 1000).toISOString() };
}

export function resetOtpStateForTest(): void {
  otpStates.clear();
}

export interface SendSmsOtpResult {
  ok: true;
  mode: OtpDeliveryMode;
  provider: OtpProvider;
  challengeToken: string;
  maskedMobile: string;
  expiresInSec: number;
  demoCode?: string;
  fallbackNotice?: string;
}

export interface SendSmsOtpError {
  ok: false;
  error: string;
  status: number;
}

function buildSmsBody(code: string, purpose: OtpPurpose): string {
  const action =
    purpose === "signup"
      ? "create your eLhui account"
      : purpose === "reset"
        ? "reset your eLhui MPIN"
        : "log in to eLhui";
  return `Your eLhui verification code is ${code} to ${action}. Valid for 5 minutes. Never share this code.`;
}

async function deliverViaSemaphore(
  mobile: string,
  code: string,
  purpose: OtpPurpose
): Promise<{ sent: boolean; detail?: string }> {
  const apiKey = process.env.SEMAPHORE_API_KEY?.trim();
  if (!apiKey) return { sent: false };

  const senderName = process.env.SEMAPHORE_SENDER_NAME?.trim();
  const payload: Record<string, string> = {
    apikey: apiKey,
    number: mobile,
    message: buildSmsBody(code, purpose),
    code,
  };
  if (senderName) {
    payload.sendername = senderName;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch("https://api.semaphore.co/api/v4/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      return { sent: false, detail: `Semaphore HTTP ${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      detail: err instanceof Error ? err.message : "Semaphore request failed",
    };
  } finally {
    clearTimeout(timer);
  }
}

async function deliverViaTwilio(
  mobile: string,
  code: string,
  purpose: OtpPurpose
): Promise<{ sent: boolean; detail?: string }> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const fromNumber = process.env.TWILIO_FROM_NUMBER?.trim();
  const toNumber = toInternationalPhMobile(mobile);
  if (!accountSid || !authToken || !fromNumber || !toNumber) {
    return { sent: false };
  }

  const form = new URLSearchParams();
  form.set("To", toNumber);
  form.set("From", fromNumber);
  form.set("Body", buildSmsBody(code, purpose));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
        signal: controller.signal,
      }
    );
    if (!res.ok) {
      return { sent: false, detail: `Twilio HTTP ${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      detail: err instanceof Error ? err.message : "Twilio request failed",
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Hybrid SMS OTP dispatcher:
 * - Uses Semaphore PH if SEMAPHORE_API_KEY is configured
 * - Otherwise uses Twilio if TWILIO_ACCOUNT_SID / AUTH_TOKEN / FROM_NUMBER are configured
 * - Otherwise automatically returns a demo OTP challenge for zero-fail hackathon testing
 */
export async function sendSmsOtp(
  rawMobile: string,
  purpose: OtpPurpose
): Promise<SendSmsOtpResult | SendSmsOtpError> {
  const challenge = createOtpChallenge(rawMobile, purpose);
  if (!challenge) {
    return {
      ok: false,
      error: "Invalid PH mobile number.",
      status: 400,
    };
  }

  const hasSemaphore = Boolean(process.env.SEMAPHORE_API_KEY?.trim());
  const hasTwilio = Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      process.env.TWILIO_FROM_NUMBER?.trim()
  );

  const allowErrorFallback =
    process.env.SMS_DEMO_FALLBACK === "true" ||
    process.env.NODE_ENV !== "production";

  if (hasSemaphore) {
    const result = await deliverViaSemaphore(
      challenge.mobile,
      challenge.code,
      purpose
    );
    if (result.sent) {
      return {
        ok: true,
        mode: "sms",
        provider: "semaphore",
        challengeToken: challenge.challengeToken,
        maskedMobile: challenge.maskedMobile,
        expiresInSec: challenge.expiresInSec,
      };
    }
    if (!allowErrorFallback) {
      return {
        ok: false,
        error: "Unable to deliver SMS right now. Please try again shortly.",
        status: 502,
      };
    }
    console.warn("[SMS OTP] Semaphore failed, using demo fallback:", result.detail);
    return {
      ok: true,
      mode: "demo",
      provider: "demo",
      challengeToken: challenge.challengeToken,
      maskedMobile: challenge.maskedMobile,
      expiresInSec: challenge.expiresInSec,
      demoCode: challenge.code,
      fallbackNotice: "SMS provider unavailable — showing Demo OTP code.",
    };
  }

  if (hasTwilio) {
    const result = await deliverViaTwilio(
      challenge.mobile,
      challenge.code,
      purpose
    );
    if (result.sent) {
      return {
        ok: true,
        mode: "sms",
        provider: "twilio",
        challengeToken: challenge.challengeToken,
        maskedMobile: challenge.maskedMobile,
        expiresInSec: challenge.expiresInSec,
      };
    }
    if (!allowErrorFallback) {
      return {
        ok: false,
        error: "Unable to deliver SMS right now. Please try again shortly.",
        status: 502,
      };
    }
    console.warn("[SMS OTP] Twilio failed, using demo fallback:", result.detail);
    return {
      ok: true,
      mode: "demo",
      provider: "demo",
      challengeToken: challenge.challengeToken,
      maskedMobile: challenge.maskedMobile,
      expiresInSec: challenge.expiresInSec,
      demoCode: challenge.code,
      fallbackNotice: "SMS provider unavailable — showing Demo OTP code.",
    };
  }

  // Zero-fail demo mode when no SMS provider keys are configured
  return {
    ok: true,
    mode: "demo",
    provider: "demo",
    challengeToken: challenge.challengeToken,
    maskedMobile: challenge.maskedMobile,
    expiresInSec: challenge.expiresInSec,
    demoCode: challenge.code,
  };
}
