import { router } from 'expo-router';
import { Text } from 'react-native';
import { Button, Card, Notice, P, Screen } from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';
import { ALLERGEN_LABEL, DIET_LABEL } from '../../src/lib/labels';
import { useProfile } from '../../src/lib/profile';
import { clearAll } from '../../src/notifications/scheduler';

export default function ProfileTab() {
  const { session, signOut, adapter } = useAuth();
  const { profile, permission, error } = useProfile();
  const diet = [...profile.diets.map((d) => DIET_LABEL[d]), ...profile.allergies.map((a) => `No ${ALLERGEN_LABEL[a].toLowerCase()}`)];
  return (
    <Screen>
      <Card>
        <Text className="text-lg font-semibold text-ink">{session?.email}</Text>
        {adapter.mode === 'dev' ? <P muted className="text-sm">Development sign-in (secure accounts pending)</P> : null}
      </Card>
      {error ? <Notice tone="warn">{error}</Notice> : null}
      <Card testID="profile-diet" onPress={() => router.push('/settings/diet')}>
        <Text className="text-base font-semibold text-ink">Dietary preferences</Text>
        <Text className="text-ink-muted">{diet.length ? diet.join(' · ') : 'None set'}</Text>
      </Card>
      <Card testID="profile-reminders" onPress={() => router.push('/settings/notifications')}>
        <Text className="text-base font-semibold text-ink">Reminders</Text>
        <Text className="text-ink-muted">
          {permission === 'granted' ? `${profile.notifyLeadDays} day(s) before${profile.notifyOnExpiryDay ? ' and on the day' : ''}, at ${profile.notifyHour}:00` : 'Off: notification permission not granted'}
        </Text>
      </Card>
      <Card onPress={() => router.push('/settings/poc')}>
        <Text className="text-base font-semibold text-ink">Device checks</Text>
        <Text className="text-ink-muted">Camera, barcode and reminder tests for the project report</Text>
      </Card>
      <Button
        testID="profile-signout"
        title="Sign out"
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
