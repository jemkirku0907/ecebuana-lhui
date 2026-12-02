import { describe, expect, it } from "vitest";
import {
  formatMobile,
  hashPin,
  isValidPinFormat,
  maskMobile,
  normalizePhMobile,
  safeNextPath,
} from "../auth";

describe("lib/auth.ts — demo login helpers", () => {
  it("normalizes PH mobile numbers and rejects invalid ones", () => {
    expect(normalizePhMobile("0917 555 0142")).toBe("09175550142");
    expect(normalizePhMobile("+63 917-555-0142")).toBe("09175550142");
    expect(normalizePhMobile("639175550142")).toBe("09175550142");
    expect(normalizePhMobile("0817 555 0142")).toBeNull();
    expect(normalizePhMobile("0917 555 014")).toBeNull();
    expect(formatMobile("09175550142")).toBe("0917 555 0142");
    expect(maskMobile("09175550142")).toBe("0917 ••• 0142");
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
