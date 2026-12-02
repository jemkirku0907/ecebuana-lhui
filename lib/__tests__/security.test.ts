import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  CLOUDFLARE_TEST_SECRET_KEY,
  checkRateLimit,
  resetRateLimitsForTest,
  signSessionToken,
  verifySessionToken,
} from "../security";

describe("lib/security.ts — Turnstile cookie & rate limiter", () => {
  beforeEach(() => {
    resetRateLimitsForTest();
  });

  it("signs and verifies turnstile and staff session tokens", () => {
    const token = signSessionToken("turnstile");
    expect(verifySessionToken(token, "turnstile")).toBe(true);
    expect(verifySessionToken(token, "staff")).toBe(false);
    expect(verifySessionToken(`${token}tampered`, "turnstile")).toBe(false);
  });

  it("rejects cookies forged with the public Cloudflare test secret", () => {
    const exp = Math.floor(Date.now() / 1000) + 900;
    const payload = `staff.${exp}`;
    const forgedSig = createHmac("sha256", CLOUDFLARE_TEST_SECRET_KEY)
      .update(payload)
      .digest("hex");
    expect(verifySessionToken(`${payload}.${forgedSig}`, "staff")).toBe(false);
  });

  it("allows 20 requests per minute and blocks the 21st request (429)", () => {
    const start = 1_700_000_000_000;
    for (let i = 1; i <= 20; i++) {
      const res = checkRateLimit("10.0.0.1", "lhui", 20, 60_000, start);
      expect(res.allowed).toBe(true);
    }
    const blocked = checkRateLimit("10.0.0.1", "lhui", 20, 60_000, start);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);

    // After 60 seconds window resets
    const afterWindow = checkRateLimit(
      "10.0.0.1",
      "lhui",
      20,
      60_000,
      start + 61_000
    );
    expect(afterWindow.allowed).toBe(true);
  });
});
