import { router } from 'expo-router';
import { Text } from 'react-native';
import { Card, P, Screen } from '../../src/components/ui';
import { useI18n } from '../../src/i18n';

const OPTIONS = [
  { id: 'manual', href: '/item/new' },
  { id: 'barcode', href: '/scan/barcode' },
  { id: 'photo', href: '/scan/photo' },
] as const;

export default function Add() {
  const { t } = useI18n();
  return (
    <Screen>
      <P muted>{t.add.prompt}</P>
      {OPTIONS.map((o) => {
        const [title, body] = t.add[o.id];
        return (
          <Card key={o.id} testID={`add-${o.id}`} onPress={() => router.push(o.href)}>
            <Text className="text-lg font-semibold text-ink">{title}</Text>
            <Text className="text-ink-muted">{body}</Text>
          </Card>
        );
      })}
    </Screen>
  );
}
