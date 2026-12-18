import { router } from 'expo-router';
import { Text } from 'react-native';
import { Card, P, Screen } from '../../src/components/ui';

const OPTIONS = [
  { id: 'manual', title: 'Enter manually', body: 'Type the name, storage and expiry date.', href: '/item/new' },
  { id: 'barcode', title: 'Scan a barcode', body: 'Packaged food: fill in name and brand automatically.', href: '/scan/barcode' },
  { id: 'photo', title: 'Recognise from a photo', body: 'AI suggests ingredient names. You review every item.', href: '/scan/photo' },
] as const;

export default function Add() {
  return (
    <Screen>
      <P muted>How would you like to add food?</P>
      {OPTIONS.map((o) => (
        <Card key={o.id} testID={`add-${o.id}`} onPress={() => router.push(o.href)}>
          <Text className="text-lg font-semibold text-ink">{o.title}</Text>
          <Text className="text-ink-muted">{o.body}</Text>
        </Card>
      ))}
    </Screen>
  );
}
