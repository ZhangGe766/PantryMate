import { router } from 'expo-router';
import { Text } from 'react-native';
import { Button, Card, Notice, P, Screen } from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';
import { useI18n } from '../../src/i18n';
import { useProfile } from '../../src/lib/profile';
import { clearAll } from '../../src/notifications/scheduler';

export default function ProfileTab() {
  const { session, signOut, adapter } = useAuth();
  const { profile, permission, error } = useProfile();
  const { t } = useI18n();
  const p = t.profile;
  const diet = [...profile.diets.map((d) => t.diet[d]), ...profile.allergies.map((a) => p.noAllergen(t.allergen[a]))];
  return (
    <Screen>
      <Card>
        <Text className="text-lg font-semibold text-ink">{session?.email}</Text>
        {adapter.mode === 'dev' ? <P muted className="text-sm">{p.devSignIn}</P> : null}
      </Card>
      {error ? <Notice tone="warn">{error}</Notice> : null}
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
      <Card testID="profile-language" onPress={() => router.push('/settings/language')}>
        <Text className="text-base font-semibold text-ink">{p.language}</Text>
        <Text className="text-ink-muted">{t.languageName}</Text>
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
