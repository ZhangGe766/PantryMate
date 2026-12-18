import { en, type Messages } from './en';
import { th } from './th';
import { zh } from './zh';

/**
 * UI language core (ADR-034). Pure TypeScript, no React or Expo imports, so it is unit-tested
 * and usable from non-UI modules (API errors, reminder text).
 * English is the default and the fallback.
 */
export const LOCALES = ['en', 'zh', 'th'] as const;
export type Locale = (typeof LOCALES)[number];
/** What the user picked: a language, or "follow the phone". */
export type LocalePreference = Locale | 'system';

export const CATALOGUES: Record<Locale, Messages> = { en, zh, th };

/** First supported language in the phone's preferred list (BCP 47 tags, e.g. "zh-Hans-CN", "th-TH"). */
export function pickLocale(tags: readonly (string | null | undefined)[]): Locale {
  for (const tag of tags) {
    const lang = tag?.toLowerCase().split(/[-_]/)[0];
    if (lang && (LOCALES as readonly string[]).includes(lang)) return lang as Locale;
  }
  return 'en';
}

export function isLocalePreference(v: unknown): v is LocalePreference {
  return v === 'system' || (LOCALES as readonly unknown[]).includes(v);
}

let current: Locale = 'en';
/** Language in use now. Non-React code (errors, reminders) reads it at call time. */
export function getLocale(): Locale {
  return current;
}
export function setCurrentLocale(l: Locale) {
  current = l;
}
/** Messages for the language in use (or a given one). */
export function m(locale: Locale = current): Messages {
  return CATALOGUES[locale];
}

const MONTHS: Record<Locale, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  zh: [],
  th: ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'],
};

/**
 * Calendar date (YYYY-MM-DD) in the language's usual order:
 * en "18 Dec 2026", zh "2026年12月18日", th "18 ธ.ค. 2026".
 * Hand-built rather than Intl: Hermes' Intl data differs between devices, and th-TH would
 * switch to the Buddhist-era year (2569) while the date field takes Gregorian YYYY-MM-DD.
 * Invalid input is returned unchanged.
 */
export function formatDate(iso: string, locale: Locale = current): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const [y, mo, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return iso;
  if (locale === 'zh') return `${y}年${mo}月${d}日`;
  return `${d} ${MONTHS[locale][mo - 1]} ${y}`;
}

/** List joiner in the language's style ("a, b" / "a、b"). */
export function joinList(items: string[], locale: Locale = current): string {
  return items.join(locale === 'zh' ? '、' : ', ');
}

/**
 * User-facing text for an API error: the translation for its code when there is one,
 * otherwise the server's own (English) message, otherwise a generic line.
 */
export function apiErrorText(code: string, serverMessage: string | undefined, locale: Locale = current): string {
  const msgs = m(locale);
  if (code === 'NETWORK') return msgs.errors.network;
  return msgs.errors.api[code] ?? serverMessage ?? msgs.errors.generic;
}
