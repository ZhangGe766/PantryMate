import { Text, View } from 'react-native';
import { CATEGORY_LABEL, ZONE_LABEL } from '../lib/labels';
import type { Item } from '../lib/types';
import { Card, DaysLeft, UrgencyBadge } from './ui';

const BAR: Record<Item['urgency'], string> = { expired: 'bg-expired', expiring_soon: 'bg-soon', fresh: 'bg-fresh', no_date: 'bg-gray-300' };

export function ItemRow({ item, onPress }: { item: Item; onPress: () => void }) {
  return (
    <Card onPress={onPress} className="flex-row gap-3 p-3" testID={`item-row-${item.name}`}>
      <View className={`w-1.5 rounded-full ${BAR[item.urgency]}`} />
      <View className="flex-1 gap-1">
        <View className="flex-row items-center justify-between gap-2">
          <Text className="flex-1 text-base font-semibold text-ink" numberOfLines={1}>{item.name}</Text>
          <UrgencyBadge urgency={item.urgency} />
        </View>
        <DaysLeft daysLeft={item.daysLeft} urgency={item.urgency} />
        <Text className="text-sm text-ink-muted">
          {item.quantity} {item.unit} · {ZONE_LABEL[item.zone]} · {CATEGORY_LABEL[item.category]}
        </Text>
      </View>
    </Card>
  );
}
