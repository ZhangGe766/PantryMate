import { useEffect, useState } from 'react';
import { Linking, Switch, Text, View } from 'react-native';
import { Button, Card, H2, Notice, P, Screen, Stepper } from '../../src/components/ui';
import { useI18n } from '../../src/i18n';
import { useProfile } from '../../src/lib/profile';
import { requestPermission, scheduledCount } from '../../src/notifications/scheduler';

export default function NotificationSettings() {
  const { profile, save, permission, refreshPermission, resyncReminders, loaded } = useProfile();
  const { t } = useI18n();
  const n = t.notif;
  const [lead, setLead] = useState(profile.notifyLeadDays);
  const [dayOf, setDayOf] = useState(profile.notifyOnExpiryDay);
  const [hour, setHour] = useState(profile.notifyHour);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!loaded) return;
    setLead(profile.notifyLeadDays);
    setDayOf(profile.notifyOnExpiryDay);
    setHour(profile.notifyHour);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  useEffect(() => {
    scheduledCount().then(setCount).catch(() => setCount(null));
  }, [msg]);

  async function enable() {
    const p = await requestPermission();
    await refreshPermission();
    if (p === 'granted') {
      const r = await resyncReminders();
      setMsg(r ? n.onScheduled(r.scheduled) : n.onNoInventory);
    } else if (p === 'denied') {
      setMsg(n.blockedMsg);
    }
  }

  async function submit() {
    setBusy(true);
    setMsg(null);
    try {
      // Resync with the profile the server just returned: the context value is still the old
      // one inside this handler, and using it would reschedule with the previous lead time.
      const saved = await save({ notifyLeadDays: lead, notifyOnExpiryDay: dayOf, notifyHour: hour });
      const r = await resyncReminders(saved);
      setMsg(r ? n.saved(r.scheduled) : n.savedNoInventory);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Card className="gap-2">
        <H2>{n.permission}</H2>
        <P muted>{permission === 'granted' ? n.allowed : permission === 'denied' ? n.blocked : n.notYet}</P>
        {permission === 'undetermined' ? <Button testID="notif-enable" title={n.turnOn} onPress={enable} /> : null}
        {permission === 'denied' ? <Button title={n.openSettings} variant="secondary" onPress={() => Linking.openSettings()} /> : null}
        <P muted className="text-sm">{n.withoutPermission}</P>
      </Card>
      <Card className="gap-3">
        <H2>{n.when}</H2>
        <View className="flex-row items-center justify-between">
          <Text className="flex-1 text-ink">{n.daysBefore}</Text>
          <Stepper testID="notif-lead" value={lead} onChange={setLead} min={0} max={7} />
        </View>
        <View className="flex-row items-center justify-between">
          <Text className="flex-1 text-ink">{n.onDay}</Text>
          <Switch value={dayOf} onValueChange={setDayOf} />
        </View>
        <View className="flex-row items-center justify-between">
          <Text className="flex-1 text-ink">{n.time}</Text>
          <Stepper value={hour} onChange={setHour} min={6} max={21} />
        </View>
        <P muted className="text-sm">{n.atHour(hour)}</P>
      </Card>
      {msg ? <Notice>{msg}</Notice> : null}
      <Button testID="notif-save" title={t.common.save} onPress={submit} loading={busy || !loaded} />
      {count != null ? <P muted className="text-sm">{n.count(count)}</P> : null}
    </Screen>
  );
}
