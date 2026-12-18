import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Button, Loading, Notice, P, Screen } from '../../src/components/ui';
import { api, ApiError } from '../../src/lib/api';
import { ScanConfirmer } from '../../src/lib/barcode';

const TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const;

type State =
  | { kind: 'scanning' }
  | { kind: 'looking'; code: string }
  | { kind: 'notFound'; code: string }
  | { kind: 'failed'; code: string; message: string };

export default function BarcodeScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const poc = mode === 'poc';
  const [permission, requestPermission] = useCameraPermissions();
  const [state, setState] = useState<State>({ kind: 'scanning' });
  const [log, setLog] = useState<{ t: string; type: string; data: string }[]>([]);
  const busy = useRef(false);
  const confirmer = useRef(new ScanConfirmer());

  async function onScan(r: BarcodeScanningResult) {
    if (poc) {
      // PoC-3: record every distinct decode with its time so results can be copied into the test record.
      setLog((l) => (l.some((x) => x.data === r.data) ? l : [{ t: new Date().toLocaleTimeString(), type: r.type, data: r.data }, ...l]));
      return;
    }
    if (busy.current) return;
    // Wait for the same valid code in two frames: one frame once gave a wrong UPC-A (ADR-031).
    const code = confirmer.current.push(r.data, Date.now());
    if (!code) return;
    busy.current = true;
    setState({ kind: 'looking', code });
    try {
      const res = await api.lookupBarcode(code);
      if (res.found) {
        const p = res.product;
        router.replace({
          pathname: '/item/new',
          params: { name: p.name, brand: p.brand ?? '', category: p.category, barcode: p.barcode, zone: p.zone ?? '', unit: p.unit ?? '', source: res.source },
        });
      } else {
        setState({ kind: 'notFound', code });
      }
    } catch (e) {
      setState({ kind: 'failed', code, message: e instanceof ApiError ? e.message : 'Lookup failed.' });
    }
  }

  const manual = (code: string) => router.replace({ pathname: '/item/new', params: { barcode: /^\d{8}$|^\d{12,14}$/.test(code) ? code : '' } });
  const again = () => {
    busy.current = false;
    confirmer.current.reset();
    setState({ kind: 'scanning' });
  };

  if (!permission) return <Loading />;
  if (!permission.granted) {
    return (
      <Screen>
        <P>PantryMate needs the camera to read barcodes. Photos are not taken in this mode.</P>
        <Button title="Allow camera" onPress={requestPermission} />
        <Button title="Enter item manually" variant="ghost" onPress={() => router.replace('/item/new')} />
      </Screen>
    );
  }

  return (
    <View className="flex-1 bg-black">
      {state.kind === 'scanning' ? (
        <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: [...TYPES] }} onBarcodeScanned={onScan} />
      ) : (
        <View className="flex-1 bg-white" />
      )}
      <View className="gap-3 bg-white p-4 pb-8">
        {state.kind === 'scanning' && !poc ? <P muted>Point the camera at the barcode on the package.</P> : null}
        {state.kind === 'looking' ? <Loading label={`Looking up ${state.code}…`} /> : null}
        {state.kind === 'notFound' ? (
          <>
            <Notice>No product found for {state.code}. You can enter it manually; the barcode is kept.</Notice>
            <Button testID="barcode-manual" title="Enter manually" onPress={() => manual(state.code)} />
            <Button title="Scan again" variant="ghost" onPress={again} />
          </>
        ) : null}
        {state.kind === 'failed' ? (
          <>
            <Notice tone="warn">{state.message}</Notice>
            <Button title="Try again" onPress={again} />
            <Button testID="barcode-manual" title="Enter manually" variant="secondary" onPress={() => manual(state.code)} />
          </>
        ) : null}
        {poc ? (
          <ScrollView style={{ maxHeight: 220 }}>
            <Text className="font-semibold text-ink">PoC-3 decoded barcodes: {log.length}</Text>
            {log.map((x) => (
              <Text key={x.data} className="font-mono text-sm text-ink">{x.t}  {x.type}  {x.data}</Text>
            ))}
          </ScrollView>
        ) : null}
        {state.kind === 'scanning' ? <Button title="Enter manually instead" variant="ghost" onPress={() => router.replace('/item/new')} /> : null}
      </View>
    </View>
  );
}
