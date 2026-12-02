import { calculatePawnCosts, formatPeso } from "./cost";
import type { SupportedLocale } from "./demoData";

export type LhuiAction =
  | "value_range"
  | "talking_points"
  | "teller_assist";

export interface LhuiContext {
  locale: SupportedLocale;
  itemName: string;
  principal: number;
  monthlyRate?: number;
  renewals: number;
  daysLeft: number;
  points24k: number;
  savedAmount: number;
  workCritical: boolean;
  aiValueLow: number;
  aiValueHigh: number;
  question?: string;
}

export interface LhuiResponseData {
  valueRange?: {
    low: number;
    high: number;
    confidence: "High" | "Medium";
    rationale: string;
    disclaimer: string;
  };
  talkingPoints?: string[];
  answer?: string;
  disclaimer: string;
}

export const LHUI_BASE_SYSTEM_PROMPT = `You are Lhui, a kind, practical guide for Filipino pawnshop customers.
Speak in the user's chosen language (Taglish default, Bisaya, or English).
Keep replies short, warm, and clear — like a helpful kuya or ate. Never shame.
Use ONLY the numbers provided in the JSON context. Never invent rates, fees, or approvals.
Always remind the user that the official pawn ticket is the final reference.
If renewing again looks risky, say so gently and offer a safer plan.
If an item is not worth redeeming and not work-critical, state it honestly and mention PD 114.
Keep replies under 80 words unless asked for details.`;

export function runLhuiLocalFallback(
  action: LhuiAction,
  ctx: LhuiContext
): LhuiResponseData {
  const costs = calculatePawnCosts({
    principal: ctx.principal,
    monthlyRate: ctx.monthlyRate,
    renewals: ctx.renewals,
    daysLeft: ctx.daysLeft,
    points24k: ctx.points24k,
    applyPointsDiscount: true,
  });

  const remaining = Math.max(0, costs.redeemToday - ctx.savedAmount);
  const disclaimer = costs.disclaimer;

  if (action === "value_range") {
    const rationaleByLocale: Record<SupportedLocale, string> = {
      tl: `Para sa ${ctx.itemName}, mas mataas ang resale range (${formatPeso(ctx.aiValueLow)}–${formatPeso(ctx.aiValueHigh)}) kaysa tubos na ${formatPeso(costs.redeemToday)}${ctx.workCritical ? " at gamit ito sa hanapbuhay" : ""}.`,
      ceb: `Para sa ${ctx.itemName}, mas taas ang resale range (${formatPeso(ctx.aiValueLow)}–${formatPeso(ctx.aiValueHigh)}) kaysa lukat nga ${formatPeso(costs.redeemToday)}${ctx.workCritical ? " ug gamit kini sa panginabuhi" : ""}.`,
      en: `For ${ctx.itemName}, estimated resale (${formatPeso(ctx.aiValueLow)}–${formatPeso(ctx.aiValueHigh)}) exceeds the ${formatPeso(costs.redeemToday)} redemption cost${ctx.workCritical ? " and protects daily income" : ""}.`,
    };

    return {
      valueRange: {
        low: ctx.aiValueLow,
        high: ctx.aiValueHigh,
        confidence: "High",
        rationale: rationaleByLocale[ctx.locale],
        disclaimer:
          ctx.locale === "ceb"
            ? "AI estimate lamang, dili opisyal nga appraisal."
            : ctx.locale === "en"
              ? "AI estimate only, not an official appraisal."
              : "AI estimate lamang, hindi opisyal na appraisal.",
      },
      disclaimer,
    };
  }

  if (action === "talking_points") {
    const pointsByLocale: Record<SupportedLocale, string[]> = {
      tl: [
        `I-acknowledge ang ${formatPeso(ctx.savedAmount)} na naipon niya at ang −${formatPeso(costs.pointsDiscount)} 24K Good-Payer discount (estimated tubos: ${formatPeso(costs.redeemToday)}; kulang na lang ${formatPeso(remaining)}).`,
        `Ipaliwanag nang mahinahon na naka-${ctx.renewals} renewals na siya (${formatPeso(costs.paidSoFarOnRenewals)} sa fees) habang buo pa ang ${formatPeso(costs.principal)} principal — mas makakatipid kung itutuloy ang tubos kaysa panibagong ${formatPeso(costs.renewToday)} renewal.`,
        `Dahil work-essential ang ${ctx.itemName}, i-offer ang 1-tap eCebuana Micro Savings (₱50 start, 1 ID, zero maintaining balance) pagkatapos ng tubos para may safety buffer sa susunod.`,
      ],
      ceb: [
        `Pasalamati ang iyang natigom nga ${formatPeso(ctx.savedAmount)} ug ang −${formatPeso(costs.pointsDiscount)} 24K discount (estimated lukat: ${formatPeso(costs.redeemToday)}; kulang na lang og ${formatPeso(remaining)}).`,
        `Ipasabot nga naka-${ctx.renewals} renewals na siya (${formatPeso(costs.paidSoFarOnRenewals)} sa bayranan) apan tibuok gihapon ang ${formatPeso(costs.principal)} principal — mas maayo ang paglukat kaysa lain na usab nga ${formatPeso(costs.renewToday)} renewal.`,
        `Kay gamit sa panginabuhi ang ${ctx.itemName}, itanyag ang eCebuana Micro Savings (₱50 pagsugod, 1 ID) human sa lukat aron may pondo sa sunod nga emerhensya.`,
      ],
      en: [
        `Acknowledge her ${formatPeso(ctx.savedAmount)} partial savings and −${formatPeso(costs.pointsDiscount)} 24K Good-Payer discount (estimated redemption: ${formatPeso(costs.redeemToday)}; remaining balance ${formatPeso(remaining)}).`,
        `Gently note that ${ctx.renewals} renewals already cost ${formatPeso(costs.paidSoFarOnRenewals)} while leaving the ${formatPeso(costs.principal)} principal untouched — redeeming beats another ${formatPeso(costs.renewToday)} renewal.`,
        `Since ${ctx.itemName} is work-essential, invite her to graduate into eCebuana Micro Savings (₱50 start, 1 ID, zero maintaining balance) right after redemption.`,
      ],
    };

    return {
      talkingPoints: pointsByLocale[ctx.locale],
      disclaimer,
    };
  }

  // teller_assist
  const q = (ctx.question ?? "").toLowerCase();
  const isPd114 =
    q.includes("pd 114") ||
    q.includes("auction") ||
    q.includes("sulit") ||
    q.includes("hindi matubos");

  if (isPd114) {
    const pdByLocale: Record<SupportedLocale, string> = {
      tl: `Sa ilalim ng PD 114, may 30-day maturity at 90-day grace period bago ang auction. Kung hindi matubos at ma-auction, burado na ang utang at walang dagdag na habol. ${disclaimer}`,
      ceb: `Ubos sa PD 114, adunay 30-day maturity ug 90-day grace period sa dili pa ang auction. Kon ma-auction, mapapas na ang utang ug walay dugang paningil. ${disclaimer}`,
      en: `Under PD 114, borrowers have a 30-day maturity plus 90-day grace period before auction. If auctioned, the debt is extinguished with no deficiency liability. ${disclaimer}`,
    };
    return { answer: pdByLocale[ctx.locale], disclaimer };
  }

  const answerByLocale: Record<SupportedLocale, string> = {
    tl: `Sabihin nang malinaw: "Ate, ang ${formatPeso(costs.redeemToday)} ay binubuo ng ${formatPeso(costs.principal)} principal plus accrued interest/fees, bawas na ang ${formatPeso(costs.pointsDiscount)} mula sa 24K card mo. Kung magre-renew pa ng ${formatPeso(costs.renewToday)}, hindi mababawasan ang principal." ${disclaimer}`,
    ceb: `Isulti nga tin-aw: "Ate, ang ${formatPeso(costs.redeemToday)} gilangkuban sa ${formatPeso(costs.principal)} principal ug accrued interest/fees, minus na ang ${formatPeso(costs.pointsDiscount)} gikan sa imong 24K card. Kon mag-renew pa og ${formatPeso(costs.renewToday)}, dili makuhaan ang principal." ${disclaimer}`,
    en: `Share clearly: "Your estimated ${formatPeso(costs.redeemToday)} redemption covers the ${formatPeso(costs.principal)} principal plus accrued interest/fees, already reduced by your ${formatPeso(costs.pointsDiscount)} 24K discount. Renewing again for ${formatPeso(costs.renewToday)} leaves the principal untouched." ${disclaimer}`,
  };

  return {
    answer: answerByLocale[ctx.locale],
    disclaimer,
  };
}
