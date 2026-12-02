// Replace with verified branch data before production.
import rawBranches from "../data/branches.json";

export type BranchService = "pawn" | "renew" | "redeem" | "lhui_pass";
export type WeekdayKey = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";

export interface BranchRecord {
  id: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  hours: Record<WeekdayKey, string>;
  phone: string;
  services: BranchService[];
  estimatedWaitMins: number;
  sample: boolean;
  lastVerified: string;
}

export interface BranchWithDistance extends BranchRecord {
  distanceKm: number;
}

export const SAMPLE_BRANCHES: BranchRecord[] = rawBranches as BranchRecord[];

export const CITY_CENTERS: Record<string, { lat: number; lng: number }> = {
  Taguig: { lat: 14.5176, lng: 121.0509 },
  Makati: { lat: 14.5547, lng: 121.0244 },
  "Quezon City": { lat: 14.676, lng: 121.0437 },
  Manila: { lat: 14.5995, lng: 120.9842 },
  Pasig: { lat: 14.5764, lng: 121.0851 },
  Mandaluyong: { lat: 14.5794, lng: 121.0359 },
  Paranaque: { lat: 14.4793, lng: 121.0198 },
  "Cebu City": { lat: 10.3157, lng: 123.8854 },
};

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function getManilaClock(now: Date): { weekday: WeekdayKey; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const weekdayRaw = (
    parts.find((p) => p.type === "weekday")?.value ?? "Mon"
  )
    .toLowerCase()
    .slice(0, 3) as WeekdayKey;
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0") % 24;
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");

  return { weekday: weekdayRaw, minutes: hour * 60 + minute };
}

export function getTodayHours(branch: BranchRecord, now = new Date()): string {
  const { weekday } = getManilaClock(now);
  return branch.hours[weekday] ?? "closed";
}

export function isOpenNow(branch: BranchRecord, now = new Date()): boolean {
  const { weekday, minutes } = getManilaClock(now);
  const range = branch.hours[weekday];
  if (!range || range.toLowerCase() === "closed") return false;

  const [startStr, endStr] = range.split("-");
  if (!startStr || !endStr) return false;
  const [sh, sm] = startStr.split(":").map(Number);
  const [eh, em] = endStr.split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => !Number.isFinite(n))) return false;

  const startMins = sh * 60 + sm;
  const endMins = eh * 60 + em;
  return minutes >= startMins && minutes < endMins;
}

export function sortBranchesByDistance(
  origin: { lat: number; lng: number },
  branches: BranchRecord[] = SAMPLE_BRANCHES
): BranchWithDistance[] {
  return branches
    .map((b) => ({
      ...b,
      distanceKm: haversineKm(origin.lat, origin.lng, b.lat, b.lng),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

export function getBranchById(id: string): BranchRecord {
  return (
    SAMPLE_BRANCHES.find((b) => b.id === id) ?? SAMPLE_BRANCHES[0]
  );
}
