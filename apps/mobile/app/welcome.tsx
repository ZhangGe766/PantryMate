import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Button, Card, Chip, ChipRow, Screen } from '../src/components/ui';
import { LOCALES, CATALOGUES, useI18n } from '../src/i18n';

export default function Welcome() {
  const { t, locale, setPreference } = useI18n();
  return (
    <Screen edges={['top', 'bottom']}>
      {/* Language can be chosen before signing in (ADR-034). */}
      <ChipRow>
        {LOCALES.map((l) => (
          <Chip key={l} testID={`welcome-lang-${l}`} label={CATALOGUES[l].languageName} selected={locale === l} onPress={() => setPreference(l)} />
        ))}
      </ChipRow>
      <View className="mt-4 gap-2">
        <Text className="text-4xl font-bold text-brand-dark">PantryMate</Text>
        <Text className="text-lg text-ink-muted">{t.welcome.tagline}</Text>
      </View>
      <View className="gap-3">
        {t.welcome.steps.map(([title, body], i) => (
          <Card key={i} className="flex-row items-center gap-3">
            <View className="h-9 w-9 items-center justify-center rounded-full bg-brand-light">
              <Text className="font-bold text-brand-dark">{i + 1}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-base font-semibold text-ink">{title}</Text>
              <Text className="text-ink-muted">{body}</Text>
            </View>
          </Card>
        ))}
      </View>
      <Button testID="welcome-get-started" title={t.welcome.getStarted} onPress={() => router.push('/register')} />
      <Button testID="welcome-login" title={t.welcome.haveAccount} variant="ghost" onPress={() => router.push('/login')} />
    </Screen>
  );
}
