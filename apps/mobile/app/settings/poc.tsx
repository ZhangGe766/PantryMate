import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Text } from 'react-native';
import { Button, Card, H2, Notice, P, Screen } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { API_URL } from '../../src/lib/config';
import { compressPhoto, fileSize } from '../../src/lib/image';
import { cancelById, getChannelStatus, listScheduled, requestPermission, scheduleTest } from '../../src/notifications/scheduler';

/**
 * Device checks for PoC-1/3/5. Shows raw values on screen so the tester can copy them
 * into docs/test-records/poc/. Nothing here is recorded automatically as a pass.
 */
export default function PocScreen() {
  const [lines, setLines] = useState<string[]>([]);
  const [pending, setPending] = useState<{ id: string; at: string; seconds: number }[]>([]);
  const log = (s: string) => setLines((l) => [`${new Date().toLocaleTimeString()}  ${s}`, ...l].slice(0, 40));

  const env = [
    `Device: ${Device.manufacturer ?? '?'} ${Device.modelName ?? '?'} (${Device.isDevice ? 'physical' : 'emulator/simulator'})`,
    `OS: ${Platform.OS} ${Device.osVersion ?? Platform.Version}`,
    `Expo SDK: ${Constants.expoConfig?.sdkVersion ?? '?'} · app ${Constants.expoConfig?.version ?? '?'} · ${Constants.executionEnvironment}`,
    `API: ${API_URL}`,
  ];

  async function ping() {
    try {
      const h = await api.health();
      log(`API health ok (ai=${h.ai})`);
    } catch (e) {
      log(`API health FAILED: ${(e as Error).message}`);
    }
  }

  async function photoTest(source: 'camera' | 'library') {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    if (source === 'camera') {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) return log('Camera permission denied');
    }
    const r = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const a = r.canceled ? null : r.assets[0];
    if (!a) return log('Photo cancelled');
    const measured = await fileSize(a.uri);
    const before = measured > 0 ? measured : a.fileSize ?? -1;
    const t0 = Date.now();
    const out = await compressPhoto(a.uri, a.width, a.height);
    const kb = (b: number) => (b > 0 ? `${(b / 1024).toFixed(0)} KB` : 'size unknown');
    const verdict = out.bytes <= 0 ? 'UNKNOWN (size not readable)' : out.bytes < 1024 * 1024 ? 'PASS <1MB' : 'FAIL';
    log(`Photo ${a.width}x${a.height} ${kb(before)} → ${out.width}x${out.height} ${kb(out.bytes)} (${out.bytes} B) in ${Date.now() - t0} ms · ${verdict}`);
  }

  /** Run a check and write any error into the on-screen log instead of an uncaught rejection. */
  const guard = (name: string, fn: () => Promise<unknown>) => async () => {
    try {
      await fn();
    } catch (e) {
      log(`${name} ERROR: ${(e as Error).message}`);
    }
  };

  async function notifTest(seconds: number) {
    const p = await requestPermission();
    if (p !== 'granted') return log(`Notification permission: ${p}`);
    const id = await scheduleTest(seconds);
    const at = new Date(Date.now() + seconds * 1000).toLocaleTimeString();
    setPending((x) => [...x, { id, at, seconds }]);
    log(`Scheduled test ${id.slice(0, 8)}… for ${at} (${seconds}s, channel: ${getChannelStatus() ?? 'n/a'}). Put the app in the background now.`);
  }

  async function cancelLast() {
    const last = pending.at(-1);
    if (!last) return log('Nothing to cancel');
    await cancelById(last.id);
    setPending((x) => x.slice(0, -1));
    const still = (await listScheduled()).some((n) => n.identifier === last.id);
    log(`Cancelled ${last.id.slice(0, 8)}… → still scheduled: ${still ? 'YES (FAIL)' : 'no (PASS)'}`);
  }

  async function listAll() {
    const all = await listScheduled();
    log(`Scheduled on device: ${all.length} → ${all.map((n) => n.identifier.slice(0, 8)).join(', ') || 'none'}`);
  }

  const logCard = (
    <Card className="gap-1">
      <H2>Log (newest first)</H2>
      {lines.length === 0 ? <P muted>No results yet.</P> : lines.map((l, i) => <Text key={i} className="font-mono text-xs text-ink">{l}</Text>)}
    </Card>
  );

  return (
    <Screen>
      <Notice>Use these checks on a physical phone and copy the results into the PoC test record. Results are not saved automatically.</Notice>
      <Card className="gap-1">
        <H2>Environment (PoC-1)</H2>
        {env.map((e) => <Text key={e} className="font-mono text-xs text-ink">{e}</Text>)}
        <Button title="Ping API" variant="secondary" onPress={guard('Ping', ping)} />
      </Card>
      {logCard}
      <Card className="gap-2">
        <H2>Camera & compression (PoC-3)</H2>
        <Button title="Take photo and compress" onPress={guard('Photo', () => photoTest('camera'))} />
        <Button title="Pick photo and compress" variant="secondary" onPress={guard('Photo', () => photoTest('library'))} />
        <Button title="Barcode decode test" variant="secondary" onPress={() => router.push('/scan/barcode?mode=poc')} />
      </Card>
      <Card className="gap-2">
        <H2>Local notifications (PoC-5)</H2>
        <Button title="Schedule test in 15 s" onPress={guard('Schedule', () => notifTest(15))} />
        <Button title="Schedule test in 60 s" variant="secondary" onPress={guard('Schedule', () => notifTest(60))} />
        <Button title="Cancel last scheduled test" variant="secondary" onPress={guard('Cancel', cancelLast)} />
        <Button title="List scheduled notifications" variant="ghost" onPress={guard('List', listAll)} />
      </Card>
    </Screen>
  );
}
