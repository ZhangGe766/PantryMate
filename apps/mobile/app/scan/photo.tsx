import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { Button, ErrorBox, Loading, Notice, P, Screen } from '../../src/components/ui';
import { api, ApiError } from '../../src/lib/api';
import { drafts } from '../../src/lib/drafts';
import { compressPhoto } from '../../src/lib/image';

type Phase = 'choose' | 'camera' | 'working' | 'error';

export default function PhotoScreen() {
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
      setError(e instanceof ApiError ? e.message : 'Recognition failed.');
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
      if (!p.granted) return setError('Camera permission is needed to take a photo. You can choose from your library instead.');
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
          <Button testID="photo-shutter" title="Take photo" onPress={shoot} disabled={!ready} />
          <Button title="Cancel" variant="ghost" onPress={() => setPhase('choose')} />
        </View>
      </View>
    );
  }

  return (
    <Screen>
      <P>Take a photo of one or more ingredients. The AI suggests names and categories; you review every item before anything is saved.</P>
      <Notice>The AI only identifies what the food is. It does not check freshness, safety or expiry dates.</Notice>
      {phase === 'working' ? <Loading label="Analysing photo…" /> : null}
      {phase === 'error' && error ? <ErrorBox message={error} /> : null}
      {phase === 'error' && lastUri ? <Button title="Retry with the same photo" onPress={() => send(lastUri)} /> : null}
      {phase !== 'working' ? (
        <>
          <Button testID="photo-camera" title="Take a photo" onPress={openCamera} />
          <Button testID="photo-library" title="Choose from library" variant="secondary" onPress={pick} />
          <Button title="Enter items manually" variant="ghost" onPress={() => router.replace('/item/new')} />
        </>
      ) : null}
    </Screen>
  );
}
