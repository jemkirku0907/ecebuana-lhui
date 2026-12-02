// Demo-only customer login + MPIN lock, stored on this device.
// The MPIN is never stored in plain text: we keep a salted SHA-256 hash.
// This is a client-side prototype, not a substitute for server-side auth.

export const AUTH_STORAGE_KEY = "lhui.auth.v1";
export const AUTH_SESSION_KEY = "lhui.auth.unlocked";
export const MPIN_LENGTH = 4;
export const MAX_PIN_ATTEMPTS = 3;
export const PIN_COOLDOWN_MS = 30_000;

export interface StoredAuth {
  mobile: string; // normalized 09XXXXXXXXX
  salt: string;
  pinHash: string;
  acceptedTermsAt: string;
}

/** Returns 09XXXXXXXXX for valid PH mobile numbers, otherwise null. */
export function normalizePhMobile(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, "");
  if (/^09\d{9}$/.test(digits)) return digits;
  if (/^\+639\d{9}$/.test(digits)) return `0${digits.slice(3)}`;
  if (/^639\d{9}$/.test(digits)) return `0${digits.slice(2)}`;
  return null;
}

/** 09175550142 -> "0917 ••• 0142" */
export function maskMobile(mobile: string): string {
  return `${mobile.slice(0, 4)} ••• ${mobile.slice(-4)}`;
}

/** 09175550142 -> "0917 555 0142" */
export function formatMobile(mobile: string): string {
  return `${mobile.slice(0, 4)} ${mobile.slice(4, 7)} ${mobile.slice(7)}`;
}

export function isValidPinFormat(pin: string): boolean {
  return new RegExp(`^\\d{${MPIN_LENGTH}}$`).test(pin);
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
      };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export async function createMpin(mobile: string, pin: string): Promise<void> {
  const salt = randomSalt();
  const auth: StoredAuth = {
    mobile,
    salt,
    pinHash: await hashPin(pin, salt),
    acceptedTermsAt: new Date().toISOString(),
  };
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
}

export async function verifyMpin(pin: string): Promise<boolean> {
  const auth = readStoredAuth();
  if (!auth) return false;
  return (await hashPin(pin, auth.salt)) === auth.pinHash;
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
