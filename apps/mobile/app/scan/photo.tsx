import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { Button, ErrorBox, Loading, Notice, P, Screen } from '../../src/components/ui';
import { api, ApiError } from '../../src/lib/api';
import { drafts } from '../../src/lib/drafts';
import { compressPhoto } from '../../src/lib/image';
import { useI18n } from '../../src/i18n';

type Phase = 'choose' | 'camera' | 'working' | 'error';

export default function PhotoScreen() {
  const { t } = useI18n();
  const ph = t.photo;
  const [permission, requestPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>('choose');
  const [error, setError] = useState<string | null>(null);
  const [lastUri, setLastUri] = useState<string | null>(null);
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);

  async function analyse(uri: string, width: number, height: number) {
    setPhase('working');
    setError(null);
    try {
      const small = await compressPhoto(uri, width, height);
      setLastUri(small.uri);
      await send(small.uri);
    } catch (e) {
      setError((e as Error).message);
      setPhase('error');
    }
  }

  async function send(uri: string) {
    setPhase('working');
    try {
      const res = await api.recognize(uri);
      drafts.recognition = { candidates: res.items, source: res.source, latencyMs: res.latencyMs, imageBytes: res.imageBytes };
      router.replace('/scan/confirm');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t.errors.recognitionFailed);
      setPhase('error');
    }
  }

  async function pick() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (!r.canceled && r.assets[0]) await analyse(r.assets[0].uri, r.assets[0].width, r.assets[0].height);
  }

  async function openCamera() {
    if (!permission?.granted) {
      const p = await requestPermission();
      if (!p.granted) return setError(ph.cameraPermission);
    }
    setPhase('camera');
  }

  async function shoot() {
    const pic = await camera.current?.takePictureAsync({ quality: 0.8 });
    if (pic) await analyse(pic.uri, pic.width, pic.height);
  }

  if (phase === 'camera') {
    return (
      <View className="flex-1 bg-black">
        <CameraView ref={camera} style={{ flex: 1 }} facing="back" onCameraReady={() => setReady(true)} />
        <View className="gap-2 bg-white p-4 pb-8">
          <Button testID="photo-shutter" title={ph.shutter} onPress={shoot} disabled={!ready} />
          <Button title={t.common.cancel} variant="ghost" onPress={() => setPhase('choose')} />
        </View>
      </View>
    );
  }

  return (
    <Screen>
      <P>{ph.intro}</P>
      <Notice>{t.safety.aiIdentifyOnly}</Notice>
      {phase === 'working' ? <Loading label={ph.analysing} /> : null}
      {phase === 'error' && error ? <ErrorBox message={error} /> : null}
      {phase === 'error' && lastUri ? <Button title={ph.retrySame} onPress={() => send(lastUri)} /> : null}
      {phase !== 'working' ? (
        <>
          <Button testID="photo-camera" title={ph.take} onPress={openCamera} />
          <Button testID="photo-library" title={ph.library} variant="secondary" onPress={pick} />
          <Button title={ph.manual} variant="ghost" onPress={() => router.replace('/item/new')} />
        </>
      ) : null}
    </Screen>
  );
}
