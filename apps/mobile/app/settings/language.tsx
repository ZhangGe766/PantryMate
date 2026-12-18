import { Pressable, Text, View } from 'react-native';
import { Notice, P, Screen } from '../../src/components/ui';
import { CATALOGUES, LOCALES, useI18n, type LocalePreference } from '../../src/i18n';
import { useProfile } from '../../src/lib/profile';

/**
 * UI language (ADR-034): follow the phone, or English / 简体中文 / ไทย. Stored on this phone.
 * Changing it also rewrites the text of pending reminders (their signature includes the language).
 */
export default function LanguageSettings() {
  const { t, preference, device, setPreference } = useI18n();
  const { resyncReminders, permission } = useProfile();
  const options: { id: LocalePreference; label: string; sub?: string }[] = [
    { id: 'system', label: t.language.system, sub: t.language.systemNow(CATALOGUES[device].languageName) },
    ...LOCALES.map((l) => ({ id: l, label: CATALOGUES[l].languageName })),
  ];

  async function choose(p: LocalePreference) {
    await setPreference(p);
    if (permission === 'granted') await resyncReminders();
  }

  return (
    <Screen>
      <P muted>{t.language.intro}</P>
      <View className="gap-2">
        {options.map((o) => {
          const on = preference === o.id;
          return (
            <Pressable
              key={o.id}
              testID={`lang-${o.id}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => choose(o.id)}
              className={`flex-row items-center gap-3 rounded-2xl border p-4 ${on ? 'border-brand bg-brand-light' : 'border-gray-200 bg-white'}`}
            >
              <View className={`h-5 w-5 items-center justify-center rounded-full border-2 ${on ? 'border-brand' : 'border-gray-400'}`}>
                {on ? <View className="h-2.5 w-2.5 rounded-full bg-brand" /> : null}
              </View>
              <View className="flex-1">
                <Text className="text-base font-semibold text-ink">{o.label}</Text>
                {o.sub ? <Text className="text-sm text-ink-muted">{o.sub}</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      <Notice>{t.language.note}</Notice>
    </Screen>
  );
}
