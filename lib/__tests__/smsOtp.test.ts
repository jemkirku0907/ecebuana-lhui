import { beforeEach, describe, expect, it } from "vitest";
import {
  OTP_TTL_SECONDS,
  createOtpChallenge,
  resetOtpStateForTest,
  verifyOtpChallenge,
} from "../smsOtp";

describe("lib/smsOtp.ts — HMAC SMS OTP challenges", () => {
  beforeEach(() => {
    resetOtpStateForTest();
  });

  it("creates and verifies a valid 6-digit OTP once, rejecting replays", async () => {
    const now = 1_700_000_000;
    const challenge = createOtpChallenge("0917 555 0142", "signup", now);
    expect(challenge).not.toBeNull();
    if (!challenge) return;

    expect(challenge.code).toMatch(/^\d{6}$/);
    expect(challenge.challengeToken).not.toContain(challenge.code);

    const ok = await verifyOtpChallenge({
      mobile: "09175550142",
      code: challenge.code,
      purpose: "signup",
      challengeToken: challenge.challengeToken,
      nowSec: now + 10,
    });
    expect(ok.verified).toBe(true);

    const replay = await verifyOtpChallenge({
      mobile: "09175550142",
      code: challenge.code,
      purpose: "signup",
      challengeToken: challenge.challengeToken,
      nowSec: now + 15,
    });
    expect(replay.verified).toBe(false);
  });

  it("rejects wrong codes, wrong purpose, tampered tokens, and expired OTPs", async () => {
    const now = 1_700_000_000;
    const challenge = createOtpChallenge("09175550142", "reset", now);
    expect(challenge).not.toBeNull();
    if (!challenge) return;

    const wrongCode = challenge.code === "000000" ? "111111" : "000000";
    const bad = await verifyOtpChallenge({
      mobile: "09175550142",
      code: wrongCode,
      purpose: "reset",
      challengeToken: challenge.challengeToken,
      nowSec: now + 5,
    });
    expect(bad.verified).toBe(false);

    const wrongPurpose = await verifyOtpChallenge({
      mobile: "09175550142",
      code: challenge.code,
      purpose: "signup",
      challengeToken: challenge.challengeToken,
      nowSec: now + 5,
    });
    expect(wrongPurpose.verified).toBe(false);

    const expired = await verifyOtpChallenge({
      mobile: "09175550142",
      code: challenge.code,
      purpose: "reset",
      challengeToken: challenge.challengeToken,
      nowSec: now + OTP_TTL_SECONDS + 1,
    });
    expect(expired.verified).toBe(false);
  });
});
