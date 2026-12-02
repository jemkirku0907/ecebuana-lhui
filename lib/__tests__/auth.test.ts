import { describe, expect, it } from "vitest";
import {
  extractCardRouteId,
  formatMobile,
  hashPin,
  isValidBirthdate,
  isValidEmail,
  isValidOtpFormat,
  isValidPinFormat,
  maskCardNumber,
  maskMobile,
  normalize24kCardNumber,
  normalizePhMobile,
  safeNextPath,
  toInternationalPhMobile,
} from "../auth";

describe("lib/auth.ts — demo login, sign-up, and OTP helpers", () => {
  it("normalizes PH mobile numbers and rejects invalid ones", () => {
    expect(normalizePhMobile("0917 555 0142")).toBe("09175550142");
    expect(normalizePhMobile("+63 917-555-0142")).toBe("09175550142");
    expect(normalizePhMobile("639175550142")).toBe("09175550142");
    expect(normalizePhMobile("0817 555 0142")).toBeNull();
    expect(normalizePhMobile("0917 555 014")).toBeNull();
    expect(toInternationalPhMobile("0917 555 0142")).toBe("+639175550142");
    expect(formatMobile("09175550142")).toBe("0917 555 0142");
    expect(maskMobile("09175550142")).toBe("0917 ••• 0142");
  });

  it("validates emails, 24K card numbers, birthdates, and 6-digit OTPs", () => {
    expect(isValidEmail("juan@example.com")).toBe(true);
    expect(isValidEmail("bad-email")).toBe(false);

    expect(normalize24kCardNumber("24k 8841")).toBe("24K-8841");
    expect(normalize24kCardNumber("6291-1506-2020-8841")).toBe(
      "6291 1506 2020 8841"
    );
    expect(normalize24kCardNumber("abc")).toBeNull();
    expect(maskCardNumber("6291 1506 2020 8841")).toBe("•••• •••• •••• 8841");
    expect(extractCardRouteId("24K-8841")).toBe("24K-8841");
    expect(extractCardRouteId("6291 1506 2020 8841")).toBe("24K-8841");

    const refNow = new Date("2026-12-02T00:00:00Z");
    expect(isValidBirthdate("", refNow)).toBe(true);
    expect(isValidBirthdate("1995-05-15", refNow)).toBe(true);
    expect(isValidBirthdate("2015-01-01", refNow)).toBe(false);

    expect(isValidOtpFormat("482910")).toBe(true);
    expect(isValidOtpFormat("48291")).toBe(false);
  });

  it("accepts only 4-digit MPINs and hashes with a salt", async () => {
    expect(isValidPinFormat("1234")).toBe(true);
    expect(isValidPinFormat("123")).toBe(false);
    expect(isValidPinFormat("12a4")).toBe(false);
    const a = await hashPin("1234", "salt-a");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toContain("1234");
    expect(await hashPin("1234", "salt-a")).toBe(a);
    expect(await hashPin("1234", "salt-b")).not.toBe(a);
  });

  it("only allows same-site redirect paths after login", () => {
    expect(safeNextPath("/app?view=truecost")).toBe("/app?view=truecost");
    expect(safeNextPath("/settings")).toBe("/settings");
    expect(safeNextPath(null)).toBe("/app");
    expect(safeNextPath("https://evil.example")).toBe("/app");
    expect(safeNextPath("//evil.example")).toBe("/app");
    expect(safeNextPath("/\\evil.example")).toBe("/app");
  });
});
