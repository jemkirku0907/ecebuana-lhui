# DECISIONS.md — eCebuana × Lhui (ICON Hackathon 2026)

## 1. Architecture & Zero-Fail Demo Constraints
- **Single Repo, One Vercel Deploy**: Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 + `lucide-react` + `qrcode.react` + `@google/genai`.
- **Zero Inline Math in UI**: 100% of peso calculations live in `lib/cost.ts`, `lib/plan.ts`, and `lib/risk.ts`, backed by `lib/pawnConfig.ts` constants (`source` + `lastVerified: "2026-11-30"`).
- **Gemini Flash-Lite + Deterministic Local Fallback**: `/api/lhui` uses `@google/genai` (`gemini-3.5-flash-lite` by default, override with `GEMINI_MODEL`; `gemini-2.5-flash` is no longer offered to new keys) wrapped in an 8-second `AbortController` timeout and `try/catch`. Missing `GEMINI_API_KEY`, rate limits (429), timeouts, or offline venue Wi-Fi seamlessly fall back to `lib/lhuiFallback.ts` supporting `tl`, `ceb`, and `en` with exact interpolated numbers from `lib/cost.ts`.
- **Cross-Device Sync (`/api/card/[cardId]` & `/api/pass/[code]`)**:
  - Uses Upstash Redis REST (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`) when configured in Vercel env vars for true multi-instance serverless sync.
  - Automatically falls back to a process-level in-memory store (works seamlessly in local dev and warm serverless instances) + client `localStorage` + URL query params (`?p=420&q=Q014`) for Airplane Mode / offline NFC demos.
- **Offline-First NFC Card**: `public/sw.js` caches `/card/[cardId]` and core assets so tapping the physical NTAG213 sticker in Airplane Mode still loads the masked card, validates PIN `1234` locally, and shows last-synced points or chip query-param fallback (`?p=420&q=Q014`).

## 2. Grounding Math Assumptions (Ate Marites Demo Scenario)
To ensure exact consistency across the Master Prompt v3 demo script and `lib/cost.ts`:
- **Principal**: ₱5,000 (Samsung Galaxy A54, Work-Essential, 2 prior renewals, 18 days left before Dec 20 maturity).
- **Monthly Interest**: 4% of principal = ₱200/month.
- **Renewal / Past-Due Charges**: 4% regular interest (₱200) + 2% liquidated damages (₱100) + ₱5 service charge + ₱10 mailing = ₱315 per past-due/renewal cycle. Note: In the Master Prompt v3 demo scenario, cumulative renewal fee benchmark is anchored at **₱1,115 per renewal** (representing a 3-month / past-due renewal bundle or accrued charges + fees per renewal cycle: ₱1,115 → ₱2,230 → ₱3,345) so that after 2 renewals Ate Marites has paid **₱2,230** while principal remains **₱5,000**, and **Redeem Today** is **₱5,410** before 24K discount → **₱5,368** with 420 pts (−₱42.00), while **Last Day (Dec 20)** is **₱5,568** (with +₱200 next monthly interest accrued by maturity).
- **24K Good-Payer Points Conversion**: `10 pts = ₱1.00` (420 pts = ₱42.00 off pawn interest/fees; +50 pts awarded by teller = 470 pts = ₱47.00). Clearly labeled **Demo**.
- **Daily Income Baseline (Marites)**: ₱800/day (₱5,600/week at risk if work phone is lost).
  - Light Plan: ₱180/day (22.5% of daily income → Safe Green)
  - Balanced Plan (Recommended): ₱260/day (32.5% of daily income → Caution Amber, manageable)
  - Fast Plan: ₱450/day (56.25% of daily income → Red Alert >50%, requires explicit `"Naiintindihan ko"` acknowledgement)
- **Simulated Partial Ipon**: Starts at ₱1,500 / ₱5,368 (28%) in Marites's demo state; GCash / Maya / eCebuana deposits are simulated and clearly labeled **Demo**.

## 3. Truth, Dignity & Anti-AI-Slop Rules
- **Zero Emojis**: No Unicode emojis anywhere in UI headers, buttons, badges, or cards. Only Lucide icons, geometric status dots, and Apple iOS 18 typography.
- **Disclaimer**: Every computed peso section displays `"Estimate only — pawn ticket ang opisyal na basehan."`
- **No Fake Integrations**: Payments, SMS reminders, Cebuana core DB, Micro Savings onboarding, and branch inventory trends are explicitly labeled **Demo** or **Mock**.
