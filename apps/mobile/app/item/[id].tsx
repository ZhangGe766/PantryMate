import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { ItemForm } from '../../src/components/ItemForm';
import { Button, Card, DaysLeft, ErrorBox, FoodCheckNote, Loading, Notice, P, Screen, Stepper, UrgencyBadge } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { prettyDate } from '../../src/lib/dates';
import { CATEGORY_LABEL, ZONE_LABEL } from '../../src/lib/labels';
import { reminderSettings, useProfile } from '../../src/lib/profile';
import type { Item } from '../../src/lib/types';
import { useLoad } from '../../src/lib/useLoad';
import { cancelItem, syncItem } from '../../src/notifications/scheduler';

export default function ItemDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useProfile();
  const { data: item, error, loading, reload, setData } = useLoad(() => api.getItem(id), [id]);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label);
    setActionError(null);
    try {
      await fn();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const close = (status: 'consumed' | 'discarded') =>
    run(status, async () => {
      await api.updateItem(id, { status });
      await cancelItem(id).catch(() => undefined);
      router.back();
    });

  const remove = () =>
    Alert.alert('Delete item?', 'This removes the item and its reminders.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          run('delete', async () => {
            await api.deleteItem(id);
            await cancelItem(id).catch(() => undefined);
            router.back();
          }),
      },
    ]);

  const setQty = (q: number) =>
    run('qty', async () => {
      if (!item) return;
      setData({ ...item, quantity: q });
      setData(await api.updateItem(id, { quantity: q }));
    });

  if (!item) return <Screen>{error ? <ErrorBox message={error} onRetry={reload} /> : <Loading />}</Screen>;

  if (editing) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Edit item' }} />
        <ItemForm
          initial={item}
          submitLabel="Confirm changes"
          onSubmit={async (v) => {
            const updated: Item = await api.updateItem(id, v);
            // date or name changed → reschedule reminders (FR-F4-03)
            await syncItem(updated, reminderSettings(profile)).catch(() => undefined);
            setData(updated);
            setEditing(false);
          }}
        />
        <Button title="Cancel" variant="ghost" onPress={() => setEditing(false)} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: item.name }} />
      <Card className="gap-2">
        <View className="flex-row items-center justify-between">
          <Text className="flex-1 text-2xl font-bold text-ink">{item.name}</Text>
          <UrgencyBadge urgency={item.urgency} />
        </View>
        <DaysLeft daysLeft={item.daysLeft} urgency={item.urgency} />
        <P muted>Expiry date: {prettyDate(item.expiryDate)} ({item.expirySource === 'reference' ? 'from storage reference' : item.expirySource === 'printed' ? 'printed date' : 'your estimate'})</P>
        <P muted>{ZONE_LABEL[item.zone]} · {CATEGORY_LABEL[item.category]}{item.brand ? ` · ${item.brand}` : ''}</P>
      </Card>
      <Card className="flex-row items-center justify-between">
        <Text className="text-base font-semibold text-ink">Quantity ({item.unit})</Text>
        <Stepper testID="detail-qty" value={item.quantity} onChange={setQty} step={Number.isInteger(item.quantity) ? 1 : 0.5} min={0.5} />
      </Card>
      {actionError ? <ErrorBox message={actionError} /> : null}
      {item.urgency === 'expired' ? <Notice tone="warn">This item is past its date. Check it before deciding what to do.</Notice> : null}
      <Button testID="detail-consumed" title="Mark as used up" onPress={() => close('consumed')} loading={busy === 'consumed'} />
      <Button testID="detail-discarded" title="Mark as thrown away" variant="secondary" onPress={() => close('discarded')} loading={busy === 'discarded'} />
      <Button testID="detail-edit" title="Edit details" variant="secondary" onPress={() => setEditing(true)} />
      <Button testID="detail-delete" title="Delete" variant="danger" onPress={remove} loading={busy === 'delete'} />
      <FoodCheckNote />
      {loading ? <Loading label="Refreshing…" /> : null}
    </Screen>
  );
}
