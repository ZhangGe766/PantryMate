import { router } from 'expo-router';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { ItemRow } from '../../src/components/ItemRow';
import { Button, Card, Empty, ErrorBox, H2, Loading, Notice, P } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { prettyDate } from '../../src/lib/dates';
import { useProfile } from '../../src/lib/profile';
import { useLoad } from '../../src/lib/useLoad';

/** Home = expiry dashboard: urgent items are visible with zero taps (FR-F3-05). */
export default function Home() {
  const { data, error, loading, reload } = useLoad(() => api.listItems({ status: 'active' }));
  const { permission } = useProfile();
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
          <Text className="text-soon">Reminders are off. Tap to turn on expiry reminders. Your dashboard works either way.</Text>
        </Card>
      ) : null}
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data ? (
        <>
          <P muted>Today is {prettyDate(data.today)}</P>
          <View className="flex-row gap-3">
            {tile('Expired', data.counts.expired, 'bg-expired-bg', 'text-expired', 'expired')}
            {tile('Expiring soon', data.counts.expiring_soon, 'bg-soon-bg', 'text-soon', 'expiring_soon')}
            {tile('Fresh', data.counts.fresh, 'bg-fresh-bg', 'text-fresh', 'fresh')}
          </View>
          <H2>Use these first</H2>
          {urgent.length === 0 ? (
            <Empty
              title={data.items.length ? 'Nothing is expiring soon' : 'Your pantry is empty'}
              body={data.items.length ? 'Items that expire within 3 days will appear here.' : 'Add your first item to start tracking expiry dates.'}
              action={data.items.length ? undefined : <Button testID="home-add-first" title="Add an item" onPress={() => router.push('/add')} />}
            />
          ) : (
            urgent.map((i) => <ItemRow key={i.id} item={i} onPress={() => router.push(`/item/${i.id}`)} />)
          )}
          {data.counts.expiring_soon > 0 ? (
            <Button testID="home-cook" title="Find recipes for expiring food" variant="secondary" onPress={() => router.push('/recipes')} />
          ) : null}
          {data.counts.expired > 0 ? <Notice tone="warn">Expired items stay listed until you mark them consumed or discarded.</Notice> : null}
        </>
      ) : null}
    </ScrollView>
  );
}
