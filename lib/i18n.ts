import tl from "@/i18n/tl.json";
import ceb from "@/i18n/ceb.json";
import en from "@/i18n/en.json";
import type { SupportedLocale } from "./demoData";

export type TranslationDict = typeof tl;

const DICTS: Record<SupportedLocale, TranslationDict> = {
  tl,
  ceb,
  en,
};

export function getDictionary(locale: SupportedLocale): TranslationDict {
  return DICTS[locale] ?? tl;
}

export function interpolate(
  template: string,
  values: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    values[key] !== undefined ? String(values[key]) : `{${key}}`
  );
}
