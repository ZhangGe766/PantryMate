import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card, Chip, ChipRow, DemoAiBanner, Empty, Field, FoodCheckNote, Notice, P, Screen, Stepper } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { isIsoDate, prettyDate, todayIso } from '../../src/lib/dates';
import { drafts } from '../../src/lib/drafts';
import { CATEGORY_LABEL, ZONE_LABEL } from '../../src/lib/labels';
import { reminderSettings, useProfile } from '../../src/lib/profile';
import { applyReference, editIdentity, newRow, setDate, setDays, validateRows, type ReviewRow } from '../../src/lib/reviewRows';
import { CATEGORIES, ZONES } from '../../src/lib/types';
import { remindersForNewItem } from '../../src/notifications/scheduler';

/**
 * Human-in-the-loop review (F5, proposal Flow B): nothing is saved or used until the user confirms.
 * Step 1 "review": fix names and categories, delete wrong items, add missed ones.
 * Step 2 "store": per item choose storage zone, quantity and an expiry date — the printed date, or
 * an editable shelf-life duration from the USDA FoodKeeper reference — then save and schedule reminders.
 */
export default function ConfirmScreen() {
  const { profile, refreshPermission } = useProfile();
  const draft = drafts.recognition;
  const [rows, setRows] = useState<ReviewRow[]>(() => (draft?.candidates ?? []).map((c) => newRow({ name: c.name, category: c.category, confidence: c.confidence })));
  const [mode, setMode] = useState<'review' | 'store'>('review');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const today = todayIso();

  const patch = (key: string, fn: (r: ReviewRow) => ReviewRow) => setRows((rs) => rs.map((r) => (r.key === key ? fn(r) : r)));
  const { ready, problems } = validateRows(rows);

  async function lookup(rs: ReviewRow[]) {
    const out = await Promise.all(
      rs.map(async (r) => {
        // Name-aware: FoodKeeper product match first, category estimate otherwise (ADR-030).
        const ref = await api.shelfLife(r.category, r.zone, r.name).catch(() => null);
        return ref ? applyReference(r, ref, today) : r;
      }),
    );
    const byKey = new Map(out.map((r) => [r.key, r]));
    setRows((cur) => cur.map((r) => byKey.get(r.key) ?? r));
  }

  async function referenceAll() {
    setBusy('ref');
    try {
      await lookup(ready.filter((r) => !isIsoDate(r.expiryDate) || r.source === 'reference'));
    } finally {
      setBusy(null);
    }
  }

  async function referenceOne(r: ReviewRow) {
    setBusy(`ref-${r.key}`);
    try {
      await lookup([r]);
    } finally {
      setBusy(null);
    }
  }

  async function saveAll() {
    if (problems.length) return setError(`Still missing — ${problems.join('; ')}`);
    setBusy('save');
    setError(null);
    let saved = 0;
    try {
      for (const r of ready) {
        const item = await api.createItem({ name: r.name.trim(), category: r.category, zone: r.zone, quantity: r.quantity, unit: r.unit.trim(), expiryDate: r.expiryDate, expirySource: r.source });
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
      setBusy(null);
    }
  }

  function findRecipes() {
    // Flow C: photo ingredients are combined with the user's own Expiring Soon stock (server side).
    drafts.recipeRequest = { confirmedIngredients: ready.map((r) => ({ name: r.name.trim(), category: r.category })), includeExpiringInventory: true };
    router.push('/recipes/results');
  }

  return (
    <Screen>
      <DemoAiBanner source={draft?.source} />
      {draft ? <P muted className="text-sm">Analysed in {(draft.latencyMs / 1000).toFixed(1)} s · photo {(draft.imageBytes / 1024).toFixed(0)} KB</P> : null}
      {rows.length === 0 ? (
        <Empty title="No ingredients recognised" body="Try another photo with better light, or add items yourself." action={<Button title="Retake photo" onPress={() => router.replace('/scan/photo')} />} />
      ) : mode === 'review' ? (
        <Notice>Step 1 of 2 · Check each suggestion. Edit names, fix categories, remove wrong items or add missing ones.</Notice>
      ) : (
        <Notice>Step 2 of 2 · Set where each item is stored, how much, and its expiry date. Use the printed date, or a storage reference you can adjust.</Notice>
      )}

      {rows.map((r) => (
        <Card key={r.key} className="gap-3" testID={`candidate-${r.name}`}>
          <View className="flex-row items-end gap-2">
            <View className="flex-1">
              <Field
                label={r.confidence != null ? `Ingredient (AI confidence ${Math.round(r.confidence * 100)}%)` : 'Ingredient'}
                value={r.name}
                onChangeText={(v) => patch(r.key, (x) => editIdentity(x, { name: v }))}
              />
            </View>
            <Pressable accessibilityLabel={`Remove ${r.name}`} onPress={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="h-12 items-center justify-center rounded-xl bg-expired-bg px-3">
              <Text className="font-semibold text-expired">Remove</Text>
            </Pressable>
          </View>
          {r.confidence != null && r.confidence < 0.6 ? <Text className="text-sm text-expired">Low confidence — please double-check this one.</Text> : null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            {CATEGORIES.map((c) => <Chip key={c} label={CATEGORY_LABEL[c]} selected={r.category === c} onPress={() => patch(r.key, (x) => editIdentity(x, { category: c }))} />)}
          </ScrollView>

          {mode === 'store' ? (
            <>
              <ChipRow>
                {ZONES.map((z) => <Chip key={z} testID={`confirm-zone-${z}`} label={ZONE_LABEL[z]} selected={r.zone === z} onPress={() => patch(r.key, (x) => editIdentity(x, { zone: z }))} />)}
              </ChipRow>
              <View className="flex-row items-end gap-4">
                <View className="gap-1">
                  <Text className="text-sm font-medium text-ink-muted">Quantity</Text>
                  <Stepper value={r.quantity} onChange={(q) => patch(r.key, (x) => ({ ...x, quantity: q }))} step={r.quantity < 1 || !Number.isInteger(r.quantity) ? 0.5 : 1} min={0.5} />
                </View>
                <View className="flex-1">
                  <Field label="Unit" value={r.unit} onChangeText={(v) => patch(r.key, (x) => ({ ...x, unit: v }))} placeholder="pcs, g, L" />
                </View>
              </View>

              {r.source === 'reference' && r.days != null ? (
                <View className="flex-row items-center justify-between">
                  <Text className="flex-1 text-ink">Storage time (days, editable)</Text>
                  <Stepper testID="confirm-days" value={r.days} onChange={(d) => patch(r.key, (x) => setDays(x, d, today))} min={0} max={3650} />
                </View>
              ) : null}
              <Field
                label={r.source === 'reference' ? 'Expiry date (from storage reference, please check)' : 'Expiry date — printed on package (YYYY-MM-DD)'}
                value={r.expiryDate}
                onChangeText={(v) => patch(r.key, (x) => setDate(x, v))}
                placeholder={today}
                keyboardType="numbers-and-punctuation"
              />
              {isIsoDate(r.expiryDate) ? <P muted className="text-sm">{prettyDate(r.expiryDate)}</P> : null}
              <Button title="Storage reference for this item" variant="ghost" onPress={() => referenceOne(r)} loading={busy === `ref-${r.key}`} />
              {r.refNote ? <Notice>{r.refNote}</Notice> : null}
            </>
          ) : null}
        </Card>
      ))}
      <Button testID="confirm-add-row" title="+ Add an ingredient" variant="ghost" onPress={() => setRows((rs) => [...rs, newRow()])} />

      {error ? <Notice tone="warn">{error}</Notice> : null}
      {ready.length > 0 && mode === 'review' ? (
        <>
          <Button testID="confirm-to-inventory" title={`Add ${ready.length} to inventory`} onPress={() => setMode('store')} />
          <Button testID="confirm-to-recipes" title="Find recipes with these" variant="secondary" onPress={findRecipes} />
        </>
      ) : null}
      {ready.length > 0 && mode === 'store' ? (
        <>
          <Button testID="confirm-reference-all" title="Suggest dates from storage reference" variant="secondary" onPress={referenceAll} loading={busy === 'ref'} />
          <P muted className="text-sm">The AI never guesses expiry dates. Storage references (USDA FoodKeeper) are guidance; you confirm the final date.</P>
          <Button testID="confirm-save" title={`Confirm & save ${ready.length} item(s)`} onPress={saveAll} loading={busy === 'save'} />
          <Button title="Back to review" variant="ghost" onPress={() => setMode('review')} />
        </>
      ) : null}
      <FoodCheckNote />
    </Screen>
  );
}
