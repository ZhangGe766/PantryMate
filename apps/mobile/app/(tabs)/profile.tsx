import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Button, Card, Chip, ChipRow, H2, Notice, P, Screen } from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';
import { CATALOGUES, LOCALES, useI18n, type Locale } from '../../src/i18n';
import { useProfile } from '../../src/lib/profile';
import { clearAll } from '../../src/notifications/scheduler';

export default function ProfileTab() {
  const { session, signOut, adapter } = useAuth();
  const { profile, permission, error, resyncReminders } = useProfile();
  const { t, locale, preference, setPreference } = useI18n();
  const p = t.profile;
  const diet = [...profile.diets.map((d) => t.diet[d]), ...profile.allergies.map((a) => p.noAllergen(t.allergen[a]))];
  // Switch language right here in Settings; pending reminders are rewritten in the new language.
  async function pickLanguage(l: Locale) {
    await setPreference(l);
    if (permission === 'granted') await resyncReminders();
  }

  return (
    <Screen>
      <H2>{p.account}</H2>
      <Card>
        <Text className="text-lg font-semibold text-ink">{session?.email}</Text>
        {adapter.mode === 'dev' ? <P muted className="text-sm">{p.devSignIn}</P> : null}
      </Card>
      {error ? <Notice tone="warn">{error}</Notice> : null}
      <H2>{`⚙ ${p.settings}`}</H2>
      <Card testID="settings-language" className="gap-3">
        <Text className="text-base font-semibold text-ink">{LOCALES.map((l) => CATALOGUES[l].profile.language).join(' · ')}</Text>
        <ChipRow>
          {LOCALES.map((l) => (
            <Chip key={l} testID={`settings-lang-${l}`} label={CATALOGUES[l].languageName} selected={preference !== 'system' ? preference === l : false} onPress={() => pickLanguage(l)} />
          ))}
        </ChipRow>
        <View className="flex-row items-center justify-between">
          <Text className="flex-1 text-sm text-ink-muted">{preference === 'system' ? t.language.systemNow(CATALOGUES[locale].languageName) : ''}</Text>
          <Text testID="profile-language" onPress={() => router.push('/settings/language')} className="text-sm font-semibold text-brand">{p.languageMore} ›</Text>
        </View>
      </Card>
      <Card testID="profile-diet" onPress={() => router.push('/settings/diet')}>
        <Text className="text-base font-semibold text-ink">{p.diet}</Text>
        <Text className="text-ink-muted">{diet.length ? diet.join(' · ') : p.none}</Text>
      </Card>
      <Card testID="profile-reminders" onPress={() => router.push('/settings/notifications')}>
        <Text className="text-base font-semibold text-ink">{p.reminders}</Text>
        <Text className="text-ink-muted">
          {permission === 'granted' ? p.remindersOn(profile.notifyLeadDays, profile.notifyOnExpiryDay, profile.notifyHour) : p.remindersOff}
        </Text>
      </Card>
      <Card onPress={() => router.push('/settings/poc')}>
        <Text className="text-base font-semibold text-ink">{p.deviceChecks}</Text>
        <Text className="text-ink-muted">{p.deviceChecksBody}</Text>
      </Card>
      <Button
        testID="profile-signout"
        title={p.signOut}
        variant="danger"
        onPress={async () => {
          await clearAll().catch(() => undefined);
          await signOut();
          router.replace('/welcome');
        }}
      />
    </Screen>
  );
}
