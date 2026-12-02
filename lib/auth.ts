// Demo-only customer login, sign-up profile, SMS OTP helpers, and MPIN lock, stored on this device.
// The MPIN is never stored in plain text: we keep a salted SHA-256 hash.
// This is a client-side prototype, not a substitute for server-side auth.

export const AUTH_STORAGE_KEY = "lhui.auth.v1";
export const AUTH_SESSION_KEY = "lhui.auth.unlocked";
export const ACCOUNT_STORAGE_KEY = "lhui.account.v1";
export const MPIN_LENGTH = 4;
export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_SEC = 30;
export const MAX_PIN_ATTEMPTS = 3;
export const PIN_COOLDOWN_MS = 30_000;
export const DEFAULT_DEMO_CARD_ID = "24K-8841";
export const DEFAULT_BRANCH_ID = "br-bgc-market";

const ALLOWED_SERVER_CARD_IDS = new Set(["24K-8841", "24K-3319", "24K-7102"]);

export interface StoredAuth {
  mobile: string; // normalized 09XXXXXXXXX
  salt: string;
  pinHash: string;
  acceptedTermsAt: string;
  smsVerifiedAt?: string;
  fullName?: string;
  email?: string;
  cardNumber?: string;
}

export interface StoredAuthMeta {
  smsVerifiedAt?: string;
  fullName?: string;
  email?: string;
  cardNumber?: string;
}

export interface AccountProfile {
  fullName: string;
  mobile: string; // formatted "0917 555 0142"
  email: string;
  cardNumber: string; // e.g. "24K-8841" or "6291 1506 2020 8841"
  cardAutoAssigned?: boolean;
  birthdate: string; // YYYY-MM-DD or ""
  address: string;
  preferredBranchId: string;
  smsVerifiedAt?: string;
  createdAt?: string;
}

export const DEFAULT_ACCOUNT_PROFILE: AccountProfile = {
  fullName: "Marites Santos",
  mobile: "0917 555 0142",
  email: "marites.santos@demo.elhui.ph",
  cardNumber: DEFAULT_DEMO_CARD_ID,
  cardAutoAssigned: true,
  birthdate: "",
  address: "",
  preferredBranchId: DEFAULT_BRANCH_ID,
};

/** Returns 09XXXXXXXXX for valid PH mobile numbers, otherwise null. */
export function normalizePhMobile(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, "");
  if (/^09\d{9}$/.test(digits)) return digits;
  if (/^\+639\d{9}$/.test(digits)) return `0${digits.slice(3)}`;
  if (/^639\d{9}$/.test(digits)) return `0${digits.slice(2)}`;
  return null;
}

/** Converts a valid PH mobile number to E.164 (+639XXXXXXXXX). */
export function toInternationalPhMobile(input: string): string | null {
  const normalized = normalizePhMobile(input);
  if (!normalized) return null;
  return `+63${normalized.slice(1)}`;
}

/** 09175550142 -> "0917 ••• 0142" */
export function maskMobile(mobile: string): string {
  return `${mobile.slice(0, 4)} ••• ${mobile.slice(-4)}`;
}

/** 09175550142 -> "0917 555 0142" */
export function formatMobile(mobile: string): string {
  return `${mobile.slice(0, 4)} ${mobile.slice(4, 7)} ${mobile.slice(7)}`;
}

export function isValidEmail(input: string): boolean {
  const trimmed = input.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

/**
 * Normalizes a 24K Rewards Card ID ("24K-8841") or 8-16 digit card number.
 * Returns null if blank or invalid.
 */
export function normalize24kCardNumber(input: string): string | null {
  const compact = input.trim().replace(/[\s\-]/g, "").toUpperCase();
  if (!compact) return null;
  if (/^24K\d{4,8}$/.test(compact)) {
    return `24K-${compact.slice(3)}`;
  }
  if (/^\d{8,16}$/.test(compact)) {
    return compact.replace(/(.{4})/g, "$1 ").trim();
  }
  return null;
}

/** Masks card number for display while keeping the last 4 digits visible. */
export function maskCardNumber(cardNumber: string): string {
  const digits = cardNumber.replace(/\D/g, "");
  const last4 = digits.slice(-4) || "8841";
  if (cardNumber.toUpperCase().startsWith("24K-")) {
    return cardNumber.toUpperCase();
  }
  return `•••• •••• •••• ${last4}`;
}

/** Maps any linked card number to a valid /card/[cardId] route ID. */
export function extractCardRouteId(cardNumber: string | undefined): string {
  if (!cardNumber) return DEFAULT_DEMO_CARD_ID;
  const upper = cardNumber.trim().toUpperCase();
  if (ALLOWED_SERVER_CARD_IDS.has(upper)) return upper;
  return DEFAULT_DEMO_CARD_ID;
}

/** Validates an optional YYYY-MM-DD birthdate (18 to 120 years old). */
export function isValidBirthdate(
  input: string,
  now: Date = new Date()
): boolean {
  const trimmed = input.trim();
  if (!trimmed) return true;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const dob = new Date(Date.UTC(year, month - 1, day));
  if (
    dob.getUTCFullYear() !== year ||
    dob.getUTCMonth() !== month - 1 ||
    dob.getUTCDate() !== day
  ) {
    return false;
  }

  const todayYear = now.getUTCFullYear();
  const todayMonth = now.getUTCMonth() + 1;
  const todayDay = now.getUTCDate();
  let age = todayYear - year;
  if (todayMonth < month || (todayMonth === month && todayDay < day)) {
    age -= 1;
  }
  return age >= 18 && age <= 120;
}

export function isValidPinFormat(pin: string): boolean {
  return new RegExp(`^\\d{${MPIN_LENGTH}}$`).test(pin);
}

export function isValidOtpFormat(code: string): boolean {
  return new RegExp(`^\\d{${OTP_LENGTH}}$`).test(code.trim());
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function randomSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function readStoredAuth(): StoredAuth | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuth>;
    if (
      typeof parsed.mobile === "string" &&
      typeof parsed.salt === "string" &&
      typeof parsed.pinHash === "string"
    ) {
      return {
        mobile: parsed.mobile,
        salt: parsed.salt,
        pinHash: parsed.pinHash,
        acceptedTermsAt: parsed.acceptedTermsAt ?? "",
        smsVerifiedAt: parsed.smsVerifiedAt,
        fullName: parsed.fullName,
        email: parsed.email,
        cardNumber: parsed.cardNumber,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export async function createMpin(
  mobile: string,
  pin: string,
  meta?: StoredAuthMeta
): Promise<void> {
  const existing = readStoredAuth();
  const sameAccount = existing && existing.mobile === mobile ? existing : null;
  const salt = randomSalt();
  const auth: StoredAuth = {
    mobile,
    salt,
    pinHash: await hashPin(pin, salt),
    acceptedTermsAt: sameAccount?.acceptedTermsAt || new Date().toISOString(),
    smsVerifiedAt: meta?.smsVerifiedAt ?? sameAccount?.smsVerifiedAt,
    fullName: meta?.fullName ?? sameAccount?.fullName,
    email: meta?.email ?? sameAccount?.email,
    cardNumber: meta?.cardNumber ?? sameAccount?.cardNumber,
  };
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("lhui:auth-changed"));
  }
}

export async function verifyMpin(pin: string): Promise<boolean> {
  const auth = readStoredAuth();
  if (!auth) return false;
  return (await hashPin(pin, auth.salt)) === auth.pinHash;
}

export function readAccountProfile(): AccountProfile {
  try {
    const raw = localStorage.getItem(ACCOUNT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AccountProfile>;
      return {
        fullName: parsed.fullName?.trim() || DEFAULT_ACCOUNT_PROFILE.fullName,
        mobile: parsed.mobile?.trim() || DEFAULT_ACCOUNT_PROFILE.mobile,
        email: parsed.email?.trim() ?? DEFAULT_ACCOUNT_PROFILE.email,
        cardNumber: parsed.cardNumber?.trim() || DEFAULT_DEMO_CARD_ID,
        cardAutoAssigned:
          typeof parsed.cardAutoAssigned === "boolean"
            ? parsed.cardAutoAssigned
            : !parsed.cardNumber,
        birthdate: parsed.birthdate ?? "",
        address: parsed.address ?? "",
        preferredBranchId: parsed.preferredBranchId || DEFAULT_BRANCH_ID,
        smsVerifiedAt: parsed.smsVerifiedAt,
        createdAt: parsed.createdAt,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_ACCOUNT_PROFILE };
}

export function saveAccountProfile(
  partial: Partial<AccountProfile>
): AccountProfile {
  const current = readAccountProfile();
  const next: AccountProfile = {
    ...current,
    ...partial,
    cardNumber: partial.cardNumber?.trim() || current.cardNumber || DEFAULT_DEMO_CARD_ID,
  };
  try {
    localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(next));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("lhui:account-updated"));
    }
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function isSessionUnlocked(): boolean {
  try {
    return sessionStorage.getItem(AUTH_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

export function unlockSession(): void {
  try {
    sessionStorage.setItem(AUTH_SESSION_KEY, "1");
  } catch {
    // Ignore
  }
}

/** Log out: lock this session but keep the MPIN for the next login. */
export function logOut(): void {
  try {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
  } catch {
    // Ignore
  }
}

/** Forgot MPIN / switch account: remove the saved login entirely. */
export function clearStoredAuth(): void {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    sessionStorage.removeItem(AUTH_SESSION_KEY);
  } catch {
    // Ignore
  }
}

/** Only allow same-site relative paths as post-login redirects. */
export function safeNextPath(next: string | null | undefined): string {
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.includes("\\")
  ) {
    return "/app";
  }
  return next;
}
