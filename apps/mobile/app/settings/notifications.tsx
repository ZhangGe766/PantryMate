import { useEffect, useState } from 'react';
import { Linking, Switch, Text, View } from 'react-native';
import { Button, Card, H2, Notice, P, Screen, Stepper } from '../../src/components/ui';
import { useProfile } from '../../src/lib/profile';
import { requestPermission, scheduledCount } from '../../src/notifications/scheduler';

export default function NotificationSettings() {
  const { profile, save, permission, refreshPermission, resyncReminders, loaded } = useProfile();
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
      setMsg(r ? `Reminders on. ${r.scheduled} reminder(s) scheduled.` : 'Reminders on, but the inventory could not be loaded. Reminders will be set up next time the app starts.');
    } else if (p === 'denied') {
      setMsg('Notifications are blocked in system settings.');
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
      setMsg(r ? `Saved. ${r.scheduled} reminder(s) scheduled on this phone.` : 'Saved, but reminders could not be updated (inventory not loaded). They will be updated next time the app starts.');
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Card className="gap-2">
        <H2>Permission</H2>
        <P muted>{permission === 'granted' ? 'Allowed' : permission === 'denied' ? 'Blocked in system settings' : 'Not allowed yet'}</P>
        {permission === 'undetermined' ? <Button testID="notif-enable" title="Turn on reminders" onPress={enable} /> : null}
        {permission === 'denied' ? <Button title="Open system settings" variant="secondary" onPress={() => Linking.openSettings()} /> : null}
        <P muted className="text-sm">Without permission the app still shows the expiry dashboard; you just won't get alerts.</P>
      </Card>
      <Card className="gap-3">
        <H2>When to remind me</H2>
        <View className="flex-row items-center justify-between">
          <Text className="flex-1 text-ink">Days before expiry</Text>
          <Stepper testID="notif-lead" value={lead} onChange={setLead} min={0} max={7} />
        </View>
        <View className="flex-row items-center justify-between">
          <Text className="flex-1 text-ink">Also on the expiry day</Text>
          <Switch value={dayOf} onValueChange={setDayOf} />
        </View>
        <View className="flex-row items-center justify-between">
          <Text className="flex-1 text-ink">Time of day</Text>
          <Stepper value={hour} onChange={setHour} min={6} max={21} />
        </View>
        <P muted className="text-sm">At {hour}:00. Reminders are scheduled on this phone only; changing these settings updates all of them.</P>
      </Card>
      {msg ? <Notice>{msg}</Notice> : null}
      <Button testID="notif-save" title="Save" onPress={submit} loading={busy || !loaded} />
      {count != null ? <P muted className="text-sm">{count} reminder(s) currently scheduled on this phone.</P> : null}
    </Screen>
  );
}
