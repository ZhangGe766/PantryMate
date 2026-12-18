import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Button, DaysLeft, Empty, ErrorBox, Loading, P, UrgencyBadge } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { drafts } from '../../src/lib/drafts';
import { useLoad } from '../../src/lib/useLoad';

/** Entry 1 for F6: pick inventory items (expiring ones pre-selected). */
export default function Recipes() {
  const { data, error, loading, reload } = useLoad(() => api.listItems({ status: 'active' }));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const usable = (data?.items ?? []).filter((i) => i.urgency !== 'expired');

  useEffect(() => {
    if (data) setSelected(new Set(data.items.filter((i) => i.urgency === 'expiring_soon').map((i) => i.id)));
  }, [data]);

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  function find() {
    drafts.recipeRequest = { itemIds: [...selected] };
    router.push('/recipes/results');
  }

  return (
    <ScrollView className="flex-1 bg-white" contentContainerClassName="gap-3 p-4 pb-10" refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}>
      <View className="flex-row gap-2">
        <View className="flex-1"><Button testID="recipes-favorites" title="Saved recipes" variant="secondary" onPress={() => router.push('/recipes/favorites')} /></View>
        <View className="flex-1"><Button title="From a photo" variant="secondary" onPress={() => router.push('/scan/photo')} /></View>
      </View>
      <P muted>Choose ingredients. Items expiring soon are selected for you.</P>
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data && usable.length === 0 ? <Empty title="No ingredients to cook with" body="Add items to your inventory, or take a photo of ingredients." /> : null}
      {usable.map((i) => {
        const on = selected.has(i.id);
        return (
          <Pressable
            key={i.id}
            testID={`pick-${i.name}`}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            onPress={() => toggle(i.id)}
            className={`flex-row items-center gap-3 rounded-2xl border p-3 ${on ? 'border-brand bg-brand-light' : 'border-gray-200 bg-white'}`}
          >
            <View className={`h-6 w-6 items-center justify-center rounded-md border-2 ${on ? 'border-brand bg-brand' : 'border-gray-400'}`}>
              {on ? <Text className="font-bold text-white">✓</Text> : null}
            </View>
            <View className="flex-1">
              <Text className="text-base font-semibold text-ink">{i.name}</Text>
              <DaysLeft daysLeft={i.daysLeft} urgency={i.urgency} />
            </View>
            {i.urgency === 'expiring_soon' ? <UrgencyBadge urgency={i.urgency} /> : null}
          </Pressable>
        );
      })}
      {data && data.counts.expired > 0 ? <P muted className="text-sm">Expired items are not offered for recipes.</P> : null}
      <Button testID="recipes-find" title={`Find recipes (${selected.size})`} onPress={find} disabled={selected.size === 0} />
    </ScrollView>
  );
}
