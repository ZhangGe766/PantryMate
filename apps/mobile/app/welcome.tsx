import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Button, Card, Screen } from '../src/components/ui';

const STEPS = [
  ['Track', 'Log groceries by hand, barcode or photo.'],
  ['Get reminded', 'Local alerts before food expires.'],
  ['Recognise', 'AI suggests ingredient names; you confirm.'],
  ['Cook', 'Recipe ideas that use expiring food first.'],
];

export default function Welcome() {
  return (
    <Screen edges={['top', 'bottom']}>
      <View className="mt-8 gap-2">
        <Text className="text-4xl font-bold text-brand-dark">PantryMate</Text>
        <Text className="text-lg text-ink-muted">Use what you have before it expires.</Text>
      </View>
      <View className="gap-3">
        {STEPS.map(([t, b], i) => (
          <Card key={t} className="flex-row items-center gap-3">
            <View className="h-9 w-9 items-center justify-center rounded-full bg-brand-light">
              <Text className="font-bold text-brand-dark">{i + 1}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-base font-semibold text-ink">{t}</Text>
              <Text className="text-ink-muted">{b}</Text>
            </View>
          </Card>
        ))}
      </View>
      <Button testID="welcome-get-started" title="Get started" onPress={() => router.push('/register')} />
      <Button testID="welcome-login" title="I already have an account" variant="ghost" onPress={() => router.push('/login')} />
    </Screen>
  );
}
