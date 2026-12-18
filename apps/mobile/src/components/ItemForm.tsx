import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { api } from '../lib/api';
import { useI18n } from '../i18n';
import { shelfNote } from '../lib/reviewRows';
import { addDaysIso, isIsoDate, todayIso } from '../lib/dates';
import { CATEGORIES, ZONES, type Category, type ExpirySource, type ItemInput, type Zone } from '../lib/types';
import { Button, Chip, ChipRow, Field, Notice, P, Stepper } from './ui';

const SOURCES: ExpirySource[] = ['printed', 'reference', 'manual'];

export function ItemForm({
  initial, submitLabel, onSubmit, testIDPrefix = 'item',
}: {
  initial: Partial<ItemInput>;
  submitLabel: string;
  onSubmit: (v: ItemInput) => Promise<void>;
  testIDPrefix?: string;
}) {
  const { t, date } = useI18n();
  const f = t.itemForm;
  const [name, setName] = useState(initial.name ?? '');
  const [category, setCategory] = useState<Category>(initial.category ?? 'other');
  const [zone, setZone] = useState<Zone>(initial.zone ?? 'fridge');
  const [quantity, setQuantity] = useState(initial.quantity ?? 1);
  const [unit, setUnit] = useState(initial.unit ?? 'pcs');
  const [expiryDate, setExpiryDate] = useState(initial.expiryDate ?? '');
  const [source, setSource] = useState<ExpirySource>(initial.expirySource ?? 'printed');
  const [refNote, setRefNote] = useState<string | null>(null);
  const [refLoading, setRefLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function useReference() {
    setRefLoading(true);
    setRefNote(null);
    try {
      // The name lets the server match a USDA FoodKeeper product; otherwise it uses a category estimate.
      const ref = await api.shelfLife(category, zone, name);
      if (ref.suggestedExpiryDate) {
        setExpiryDate(ref.suggestedExpiryDate);
        setSource('reference');
      }
      setRefNote(shelfNote(ref, zone));
    } catch (e) {
      setRefNote((e as Error).message);
    } finally {
      setRefLoading(false);
    }
  }

  function setDate(v: string, src?: ExpirySource) {
    setExpiryDate(v);
    if (src) setSource(src);
    else if (source === 'reference') setSource('manual');
  }

  async function submit() {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = f.errName;
    if (!isIsoDate(expiryDate)) e.expiryDate = f.errDate;
    if (!unit.trim()) e.unit = f.errUnit;
    if (quantity <= 0) e.quantity = f.errQty;
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    setSubmitError(null);
    try {
      await onSubmit({
        name: name.trim(), category, zone, quantity, unit: unit.trim(), expiryDate, expirySource: source,
        brand: initial.brand, barcode: initial.barcode,
      });
    } catch (err) {
      setSubmitError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const today = todayIso();
  return (
    <View className="gap-4">
      {initial.barcode ? <P muted>{f.barcode(initial.barcode, initial.brand)}</P> : null}
      <Field testID={`${testIDPrefix}-name`} label={f.name} value={name} onChangeText={setName} placeholder={f.namePlaceholder} error={errors.name} />

      <View className="gap-2">
        <Text className="text-sm font-medium text-ink-muted">{f.category}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          {CATEGORIES.map((c) => (
            <Chip key={c} testID={`cat-${c}`} label={t.category[c]} selected={category === c} onPress={() => setCategory(c)} />
          ))}
        </ScrollView>
      </View>

      <View className="gap-2">
        <Text className="text-sm font-medium text-ink-muted">{f.storage}</Text>
        <ChipRow>
          {ZONES.map((z) => (
            <Chip key={z} testID={`zone-${z}`} label={t.zone[z]} selected={zone === z} onPress={() => setZone(z)} />
          ))}
        </ChipRow>
      </View>

      <View className="flex-row items-end gap-4">
        <View className="gap-1">
          <Text className="text-sm font-medium text-ink-muted">{f.quantity}</Text>
          <Stepper testID={`${testIDPrefix}-qty`} value={quantity} onChange={setQuantity} step={quantity < 1 || !Number.isInteger(quantity) ? 0.5 : 1} min={0.5} />
          {errors.quantity ? <Text className="text-sm text-expired">{errors.quantity}</Text> : null}
        </View>
        <View className="flex-1">
          <Field testID={`${testIDPrefix}-unit`} label={f.unit} value={unit} onChangeText={setUnit} placeholder={f.unitPlaceholder} error={errors.unit} />
        </View>
      </View>

      <View className="gap-2">
        <Field
          testID={`${testIDPrefix}-expiry`}
          label={f.expiry}
          value={expiryDate}
          onChangeText={(v) => setDate(v)}
          placeholder={today}
          keyboardType="numbers-and-punctuation"
          error={errors.expiryDate}
        />
        {isIsoDate(expiryDate) ? <P muted className="text-sm">{date(expiryDate)}</P> : null}
        <ChipRow>
          <Chip label={f.today} onPress={() => setDate(today, 'manual')} />
          <Chip label={f.plus3} onPress={() => setDate(addDaysIso(today, 3), 'manual')} />
          <Chip label={f.plus1w} onPress={() => setDate(addDaysIso(today, 7), 'manual')} />
          <Chip label={f.plus1m} onPress={() => setDate(addDaysIso(today, 30), 'manual')} />
        </ChipRow>
        <Button testID={`${testIDPrefix}-use-reference`} title={f.suggest} variant="secondary" onPress={useReference} loading={refLoading} />
        {refNote ? <Notice>{refNote}</Notice> : null}
        <Text className="text-sm font-medium text-ink-muted">{f.sourceQuestion}</Text>
        <ChipRow>
          {SOURCES.map((s) => (
            <Chip key={s} label={t.source[s]} selected={source === s} onPress={() => setSource(s)} />
          ))}
        </ChipRow>
        <P muted className="text-sm">{t.safety.referenceGuidance}</P>
      </View>

      {submitError ? <Notice tone="warn">{submitError}</Notice> : null}
      <Button testID={`${testIDPrefix}-save`} title={submitLabel} onPress={submit} loading={saving} />
    </View>
  );
}
