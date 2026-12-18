import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card, Chip, ChipRow, DemoAiBanner, Empty, Field, FoodCheckNote, Notice, P, Screen } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { drafts } from '../../src/lib/drafts';
import { isIsoDate } from '../../src/lib/dates';
import { CATEGORY_LABEL, ZONE_LABEL } from '../../src/lib/labels';
import { reminderSettings, useProfile } from '../../src/lib/profile';
import { CATEGORIES, ZONES, type Category, type ExpirySource, type Zone } from '../../src/lib/types';
import { remindersForNewItem } from '../../src/notifications/scheduler';

interface Row {
  key: string;
  name: string;
  category: Category;
  confidence?: number;
  zone: Zone;
  expiryDate: string;
  source: ExpirySource;
}

let seq = 0;
const newRow = (p: Partial<Row> = {}): Row => ({ key: String(++seq), name: '', category: 'other', zone: 'fridge', expiryDate: '', source: 'manual', ...p });

/** Human-in-the-loop review (F5): nothing is saved or used until the user confirms here. */
export default function ConfirmScreen() {
  const { profile, refreshPermission } = useProfile();
  const draft = drafts.recognition;
  const [rows, setRows] = useState<Row[]>(() =>
    (draft?.candidates ?? []).map((c) => newRow({ name: c.name, category: c.category, confidence: c.confidence, zone: c.category === 'grains_pasta' || c.category === 'canned_jarred' || c.category === 'snacks' ? 'pantry' : 'fridge' })),
  );
  const [mode, setMode] = useState<'review' | 'store'>('review');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const valid = rows.filter((r) => r.name.trim());

  async function fillReferences() {
    setBusy(true);
    try {
      const next = await Promise.all(
        rows.map(async (r) => {
          if (r.expiryDate) return r;
          // Name-aware: FoodKeeper product match first, category estimate otherwise (ADR-030).
          const ref = await api.shelfLife(r.category, r.zone, r.name).catch(() => null);
          return ref?.suggestedExpiryDate ? { ...r, expiryDate: ref.suggestedExpiryDate, source: 'reference' as const } : r;
        }),
      );
      setRows(next);
    } finally {
      setBusy(false);
    }
  }

  async function saveAll() {
    const missing = valid.filter((r) => !isIsoDate(r.expiryDate));
    if (missing.length) return setError(`Enter an expiry date (YYYY-MM-DD) for: ${missing.map((m) => m.name).join(', ')}`);
    setBusy(true);
    setError(null);
    let saved = 0;
    try {
      for (const r of valid) {
        const item = await api.createItem({ name: r.name.trim(), category: r.category, zone: r.zone, quantity: 1, unit: 'pcs', expiryDate: r.expiryDate, expirySource: r.source });
        // Drop the row as soon as it is stored, so pressing save again after an error
        // does not create the same item twice.
        setRows((rs) => rs.filter((x) => x.key !== r.key));
        saved += 1;
        await remindersForNewItem(item, reminderSettings(profile));
      }
      await refreshPermission();
      drafts.recognition = null;
      router.dismissTo('/(tabs)/inventory');
    } catch (e) {
      setError(`${saved ? `${saved} item(s) saved. ` : ''}${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  function findRecipes() {
    drafts.recipeRequest = { confirmedIngredients: valid.map((r) => ({ name: r.name.trim(), category: r.category })) };
    router.push('/recipes/results');
  }

  return (
    <Screen>
      <DemoAiBanner source={draft?.source} />
      {draft ? <P muted className="text-sm">Analysed in {(draft.latencyMs / 1000).toFixed(1)} s · photo {(draft.imageBytes / 1024).toFixed(0)} KB</P> : null}
      {rows.length === 0 ? (
        <Empty title="No ingredients recognised" body="Try another photo with better light, or add items yourself." action={<Button title="Retake photo" onPress={() => router.replace('/scan/photo')} />} />
      ) : (
        <Notice>Check each suggestion. Edit names, fix categories, delete wrong items or add missing ones.</Notice>
      )}

      {rows.map((r) => (
        <Card key={r.key} className="gap-3" testID={`candidate-${r.name}`}>
          <View className="flex-row items-end gap-2">
            <View className="flex-1">
              <Field label={r.confidence != null ? `Ingredient (AI confidence ${Math.round(r.confidence * 100)}%)` : 'Ingredient'} value={r.name} onChangeText={(v) => update(r.key, { name: v })} />
            </View>
            <Pressable accessibilityLabel={`Remove ${r.name}`} onPress={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="h-12 items-center justify-center rounded-xl bg-expired-bg px-3">
              <Text className="font-semibold text-expired">Remove</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            {CATEGORIES.map((c) => <Chip key={c} label={CATEGORY_LABEL[c]} selected={r.category === c} onPress={() => update(r.key, { category: c })} />)}
          </ScrollView>
          {mode === 'store' ? (
            <>
              <ChipRow>
                {ZONES.map((z) => (
                  <Chip
                    key={z}
                    label={ZONE_LABEL[z]}
                    selected={r.zone === z}
                    // A storage-reference date depends on the zone, so clear it when the zone changes.
                    onPress={() => update(r.key, r.source === 'reference' && r.zone !== z ? { zone: z, expiryDate: '', source: 'manual' } : { zone: z })}
                  />
                ))}
              </ChipRow>
              <Field
                label={r.source === 'reference' ? 'Expiry date (storage reference, please check)' : 'Expiry date (YYYY-MM-DD)'}
                value={r.expiryDate}
                onChangeText={(v) => update(r.key, { expiryDate: v, source: 'manual' })}
                keyboardType="numbers-and-punctuation"
              />
            </>
          ) : null}
        </Card>
      ))}
      <Button testID="confirm-add-row" title="+ Add an ingredient" variant="ghost" onPress={() => setRows((rs) => [...rs, newRow()])} />

      {error ? <Notice tone="warn">{error}</Notice> : null}
      {valid.length > 0 && mode === 'review' ? (
        <>
          <Button testID="confirm-to-inventory" title={`Add ${valid.length} to inventory`} onPress={() => setMode('store')} />
          <Button testID="confirm-to-recipes" title="Find recipes with these" variant="secondary" onPress={findRecipes} />
        </>
      ) : null}
      {valid.length > 0 && mode === 'store' ? (
        <>
          <Button title="Suggest dates from storage reference" variant="secondary" onPress={fillReferences} loading={busy} />
          <P muted className="text-sm">The AI never guesses expiry dates. Use the printed date or a storage reference, then confirm.</P>
          <Button testID="confirm-save" title={`Confirm & save ${valid.length} item(s)`} onPress={saveAll} loading={busy} />
          <Button title="Back to review" variant="ghost" onPress={() => setMode('review')} />
        </>
      ) : null}
      <FoodCheckNote />
    </Screen>
  );
}
