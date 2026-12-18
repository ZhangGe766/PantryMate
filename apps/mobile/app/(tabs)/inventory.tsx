import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { ItemRow } from '../../src/components/ItemRow';
import { Button, Chip, ChipRow, Empty, ErrorBox, Loading } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { useI18n } from '../../src/i18n';
import { ZONES, type Urgency, type Zone } from '../../src/lib/types';
import { useLoad } from '../../src/lib/useLoad';

const GROUPS: Urgency[] = ['expired', 'expiring_soon', 'fresh', 'no_date'];
const HEAD: Record<Urgency, string> = { expired: 'text-expired', expiring_soon: 'text-soon', fresh: 'text-fresh', no_date: 'text-ink-muted' };

export default function Inventory() {
  const { t } = useI18n();
  const params = useLocalSearchParams<{ urgency?: Urgency }>();
  const [zone, setZone] = useState<Zone | 'all'>('all');
  const [urgency, setUrgency] = useState<Urgency | 'all'>(params.urgency ?? 'all');
  const { data, error, loading, reload } = useLoad(() => api.listItems({ status: 'active' }));

  const visible = useMemo(
    () => (data?.items ?? []).filter((i) => (zone === 'all' || i.zone === zone) && (urgency === 'all' || i.urgency === urgency)),
    [data, zone, urgency],
  );

  return (
    <ScrollView className="flex-1 bg-white" contentContainerClassName="gap-3 p-4 pb-10" refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}>
      <ChipRow>
        <Chip label={t.inventory.allStorage} selected={zone === 'all'} onPress={() => setZone('all')} />
        {ZONES.map((z) => <Chip key={z} testID={`filter-${z}`} label={t.zone[z]} selected={zone === z} onPress={() => setZone(z)} />)}
      </ChipRow>
      <ChipRow>
        <Chip label={t.inventory.all} selected={urgency === 'all'} onPress={() => setUrgency('all')} />
        {(['expired', 'expiring_soon', 'fresh'] as Urgency[]).map((u) => (
          <Chip key={u} label={t.urgency[u]} selected={urgency === u} onPress={() => setUrgency(u)} />
        ))}
      </ChipRow>
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data && visible.length === 0 ? (
        <Empty title={t.inventory.emptyTitle} body={t.inventory.emptyBody} action={<Button title={t.inventory.addItem} onPress={() => router.push('/add')} />} />
      ) : null}
      {GROUPS.map((g) => {
        const rows = visible.filter((i) => i.urgency === g);
        if (!rows.length) return null;
        return (
          <View key={g} className="gap-2">
            <Text className={`mt-2 text-sm font-bold uppercase ${HEAD[g]}`}>{t.urgency[g]} · {rows.length}</Text>
            {rows.map((i) => <ItemRow key={i.id} item={i} onPress={() => router.push(`/item/${i.id}`)} />)}
          </View>
        );
      })}
    </ScrollView>
  );
}
