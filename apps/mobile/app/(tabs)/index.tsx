import { router } from 'expo-router';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { ItemRow } from '../../src/components/ItemRow';
import { Button, Card, Empty, ErrorBox, H2, Loading, Notice, P } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { useI18n } from '../../src/i18n';
import { useProfile } from '../../src/lib/profile';
import { useLoad } from '../../src/lib/useLoad';

/** Home = expiry dashboard: urgent items are visible with zero taps (FR-F3-05). */
export default function Home() {
  const { data, error, loading, reload } = useLoad(() => api.listItems({ status: 'active' }));
  const { permission } = useProfile();
  const { t, date } = useI18n();
  const h = t.home;
  const urgent = data?.items.filter((i) => i.urgency === 'expired' || i.urgency === 'expiring_soon') ?? [];

  const tile = (label: string, n: number, cls: string, fg: string, filter: string) => (
    <Card onPress={() => router.push(`/inventory?urgency=${filter}`)} className={`flex-1 items-center border-0 ${cls}`} testID={`tile-${filter}`}>
      <Text className={`text-3xl font-bold ${fg}`}>{n}</Text>
      <Text className={`text-sm font-semibold ${fg}`}>{label}</Text>
    </Card>
  );

  return (
    <ScrollView className="flex-1 bg-white" contentContainerClassName="gap-4 p-4 pb-10" refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}>
      {permission !== 'granted' ? (
        <Card onPress={() => router.push('/settings/notifications')} className="border-0 bg-soon-bg">
          <Text className="text-soon">{h.remindersOff}</Text>
        </Card>
      ) : null}
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data ? (
        <>
          <P muted>{h.today(date(data.today))}</P>
          <View className="flex-row gap-3">
            {tile(t.urgency.expired, data.counts.expired, 'bg-expired-bg', 'text-expired', 'expired')}
            {tile(t.urgency.expiring_soon, data.counts.expiring_soon, 'bg-soon-bg', 'text-soon', 'expiring_soon')}
            {tile(t.urgency.fresh, data.counts.fresh, 'bg-fresh-bg', 'text-fresh', 'fresh')}
          </View>
          <H2>{h.useFirst}</H2>
          {urgent.length === 0 ? (
            <Empty
              title={data.items.length ? h.nothingSoonTitle : h.emptyTitle}
              body={data.items.length ? h.nothingSoonBody : h.emptyBody}
              action={data.items.length ? undefined : <Button testID="home-add-first" title={h.addItem} onPress={() => router.push('/add')} />}
            />
          ) : (
            urgent.map((i) => <ItemRow key={i.id} item={i} onPress={() => router.push(`/item/${i.id}`)} />)
          )}
          {data.counts.expiring_soon > 0 ? (
            <Button testID="home-cook" title={h.cook} variant="secondary" onPress={() => router.push('/recipes')} />
          ) : null}
          {data.counts.expired > 0 ? <Notice tone="warn">{h.expiredStay}</Notice> : null}
        </>
      ) : null}
    </ScrollView>
  );
}
