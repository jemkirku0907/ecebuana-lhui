"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronLeft,
  Clock,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  Settings,
} from "lucide-react";
import {
  CITY_CENTERS,
  SAMPLE_BRANCHES,
  getTodayHours,
  isOpenNow,
  sortBranchesByDistance,
  type BranchService,
} from "@/lib/branches";
import { usePreferences } from "@/lib/preferences";

type FilterChip = "open" | "lhui_pass" | "redeem" | "renew";

const SERVICE_LABELS: Record<BranchService, string> = {
  pawn: "Pawn",
  renew: "Renew",
  redeem: "Redeem",
  lhui_pass: "Lhui Pass",
};

export function BranchFinderClient() {
  const router = useRouter();
  const { lang, selectedBranchId, setSelectedBranchId, markHasSavedData } =
    usePreferences();

  const [selectedCity, setSelectedCity] = useState<string>("Taguig");
  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [geoStatus, setGeoStatus] = useState<
    "idle" | "loading" | "granted" | "denied"
  >("idle");
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [activeFilters, setActiveFilters] = useState<FilterChip[]>([]);

  const now = useMemo(() => new Date(), []);

  const origin = userCoords ?? CITY_CENTERS[selectedCity] ?? CITY_CENTERS.Taguig;

  const sortedBranches = useMemo(() => {
    const all = sortBranchesByDistance(origin, SAMPLE_BRANCHES);
    return all.filter((branch) => {
      if (activeFilters.includes("open") && !isOpenNow(branch, now)) {
        return false;
      }
      if (
        activeFilters.includes("lhui_pass") &&
        !branch.services.includes("lhui_pass")
      ) {
        return false;
      }
      if (
        activeFilters.includes("redeem") &&
        !branch.services.includes("redeem")
      ) {
        return false;
      }
      if (
        activeFilters.includes("renew") &&
        !branch.services.includes("renew")
      ) {
        return false;
      }
      return true;
    });
  }, [origin, activeFilters, now]);

  const toggleFilter = (chip: FilterChip) => {
    setActiveFilters((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip]
    );
  };

  const handleRequestLocation = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoStatus("denied");
      setGeoMessage(
        "Hindi available ang GPS sa browser na ito. Piliin na lang ang lungsod sa ibaba."
      );
      return;
    }

    setGeoStatus("loading");
    setGeoMessage(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setGeoStatus("granted");
        setGeoMessage("Inayos ang listahan mula sa lokasyon mo.");
      },
      () => {
        setGeoStatus("denied");
        setGeoMessage(
          "Hindi nakuha ang lokasyon. Gamitin ang City / lugar dropdown sa ibaba."
        );
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleSelectBranch = (branchId: string) => {
    setSelectedBranchId(branchId);
    markHasSavedData();
    router.push("/app?view=pass");
  };

  const heading =
    lang === "ceb"
      ? "Pangita og Branch"
      : lang === "en"
        ? "Branch Finder"
        : "Hanapin ang Branch";

  return (
    <main className="mx-auto min-h-screen w-full max-w-[390px] bg-[#F4F6F9] pb-24">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-4 py-3.5">
        <div className="flex items-center justify-between">
          <Link
            href="/app"
            className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-[#0B5ED7]"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Home</span>
          </Link>
          <div className="text-center">
            <h1 className="text-base font-bold text-slate-900">{heading}</h1>
            <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
              Sample data
            </span>
          </div>
          <Link
            href="/settings"
            aria-label="Open Settings"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
          >
            <Settings className="h-5 w-5" />
          </Link>
        </div>
      </header>

      <div className="space-y-4 px-4 py-4">
        {/* Geolocation Card (Never requests on load) */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs leading-relaxed text-slate-600">
            Gagamitin lang namin ang lokasyon mo para hanapin ang pinakamalapit
            na branch. Hindi ito sine-save.
          </p>

          <button
            type="button"
            onClick={handleRequestLocation}
            disabled={geoStatus === "loading"}
            className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0B5ED7] px-4 text-sm font-bold text-white shadow-xs transition hover:bg-[#003876] disabled:opacity-60"
          >
            <LocateFixed className="h-4 w-4" />
            <span>
              {geoStatus === "loading"
                ? "Hinahanap ang lokasyon..."
                : "Hanapin ang pinakamalapit"}
            </span>
          </button>

          {geoMessage && (
            <p className="mt-2.5 text-xs font-medium text-slate-700">
              {geoMessage}
            </p>
          )}

          {/* City / Lugar Fallback Dropdown */}
          <div className="mt-3.5 border-t border-slate-100 pt-3">
            <label
              htmlFor="city-select"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-500"
            >
              City / lugar (fallback)
            </label>
            <select
              id="city-select"
              value={selectedCity}
              onChange={(e) => {
                setSelectedCity(e.target.value);
                setUserCoords(null);
                setGeoStatus("idle");
                setGeoMessage(null);
              }}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-[#0B5ED7] focus:bg-white"
            >
              {Object.keys(CITY_CENTERS).map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Filter Chips */}
        <section aria-label="Branch Filters" className="flex flex-wrap gap-2">
          {(
            [
              { id: "open", label: "Bukas ngayon" },
              { id: "lhui_pass", label: "May Lhui Pass" },
              { id: "redeem", label: "Redeem" },
              { id: "renew", label: "Renew" },
            ] as Array<{ id: FilterChip; label: string }>
          ).map((chip) => {
            const active = activeFilters.includes(chip.id);
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => toggleFilter(chip.id)}
                className={`min-h-[40px] rounded-full border px-3.5 text-xs font-semibold transition ${
                  active
                    ? "border-[#0B5ED7] bg-[#0B5ED7] text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </section>

        {/* Branch Results List */}
        {sortedBranches.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 text-center">
            <p className="text-sm font-bold text-slate-900">
              Walang branch na tugma sa napiling filter.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Subukang tanggalin ang ilang filter para makita ang lahat ng
              sample branches.
            </p>
            <button
              type="button"
              onClick={() => setActiveFilters([])}
              className="mt-3 min-h-[44px] rounded-xl bg-[#0B5ED7] px-4 text-xs font-bold text-white"
            >
              Ipakita lahat ng branch
            </button>
          </section>
        ) : (
          <div className="space-y-3">
            {sortedBranches.map((branch) => {
              const open = isOpenNow(branch, now);
              const hoursToday = getTodayHours(branch, now);
              const isSelected = branch.id === selectedBranchId;

              return (
                <article
                  key={branch.id}
                  className={`rounded-2xl border bg-white p-4 shadow-xs ${
                    isSelected
                      ? "border-[#0B5ED7] ring-2 ring-blue-100"
                      : "border-slate-200/80"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm font-bold text-slate-900">
                        {branch.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {branch.address}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800 tabular-nums">
                      {branch.distanceKm} km
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        open
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {open ? "Bukas ngayon" : "Sarado"}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-600 tabular-nums">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      {hoursToday === "closed" ? "Sarado ngayon" : hoursToday}
                    </span>
                  </div>

                  <p className="mt-2 text-xs font-medium text-[#003876] tabular-nums">
                    Estimated wait: ~{branch.estimatedWaitMins} min (Demo)
                  </p>

                  {/* Supported Services */}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {branch.services.map((svc) => (
                      <span
                        key={svc}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {SERVICE_LABELS[svc]}
                      </span>
                    ))}
                  </div>

                  {/* Card Actions */}
                  <div className="mt-3.5 grid grid-cols-2 gap-2">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${branch.lat},${branch.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      <Navigation className="h-3.5 w-3.5 text-[#0B5ED7]" />
                      <span>Directions</span>
                    </a>
                    <a
                      href={`tel:${branch.phone}`}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      <Phone className="h-3.5 w-3.5 text-[#0B5ED7]" />
                      <span>Tawagan</span>
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectBranch(branch.id)}
                    className={`mt-2 flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold transition ${
                      isSelected
                        ? "bg-emerald-600 text-white"
                        : "bg-[#003876] text-white hover:bg-[#0B5ED7]"
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Napili para sa Branch Pass</span>
                      </>
                    ) : (
                      <>
                        <MapPin className="h-4 w-4" />
                        <span>Piliin para sa Branch Pass</span>
                      </>
                    )}
                  </button>
                </article>
              );
            })}
          </div>
        )}

        <p className="text-center text-[11px] text-slate-400">
          Sample data lamang (lastVerified: 2026-11-30). Palitan ng verified
          branch data bago i-production.
        </p>
      </div>
    </main>
  );
}
