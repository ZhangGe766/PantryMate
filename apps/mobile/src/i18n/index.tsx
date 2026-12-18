import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { formatDate, isLocalePreference, joinList, m, pickLocale, setCurrentLocale, type Locale, type LocalePreference } from './core';
import type { Messages } from './en';

export * from './core';
export type { Messages } from './en';

const KEY = 'pm.locale.v1';

function deviceLocale(): Locale {
  try {
    return pickLocale(getLocales().map((l) => l.languageTag));
  } catch {
    return 'en';
  }
}

interface I18n {
  /** Messages of the active language. */
  t: Messages;
  locale: Locale;
  preference: LocalePreference;
  /** Language the phone asks for (used when preference is 'system'). */
  device: Locale;
  setPreference(p: LocalePreference): Promise<void>;
  date(iso: string): string;
  list(items: string[]): string;
}

const Ctx = createContext<I18n | null>(null);

/**
 * Holds the UI language. First launch follows the phone's language (zh / th / en, else English);
 * a choice made in Profile → Language is stored on this phone and wins afterwards.
 */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const [device] = useState(deviceLocale);
  const [preference, setPref] = useState<LocalePreference>('system');
  const [ready, setReady] = useState(false);
  const locale = preference === 'system' ? device : preference;
  // Keep the module-level language (errors, reminder text) in step before children render.
  setCurrentLocale(locale);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (isLocalePreference(v)) setPref(v);
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);

  const setPreference = useCallback(async (p: LocalePreference) => {
    setCurrentLocale(p === 'system' ? device : p);
    setPref(p);
    await AsyncStorage.setItem(KEY, p).catch(() => undefined);
  }, [device]);

  const value = useMemo<I18n>(
    () => ({
      t: m(locale),
      locale,
      preference,
      device,
      setPreference,
      date: (iso) => formatDate(iso, locale),
      list: (items) => joinList(items, locale),
    }),
    [locale, preference, device, setPreference],
  );

  // Wait for the stored choice (one local read) so the first screen does not flash another language.
  if (!ready) return null;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error('useI18n must be used inside LocaleProvider');
  return v;
}
