import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { api } from '../lib/api';
import { addDaysIso, isIsoDate, prettyDate, todayIso } from '../lib/dates';
import { CATEGORY_LABEL, ZONE_LABEL } from '../lib/labels';
import { CATEGORIES, ZONES, type Category, type ExpirySource, type ItemInput, type Zone } from '../lib/types';
import { Button, Chip, ChipRow, Field, Notice, P, Stepper } from './ui';

const SOURCE_LABEL: Record<ExpirySource, string> = { printed: 'Printed on package', reference: 'Storage reference', manual: 'My estimate' };

export function ItemForm({
  initial, submitLabel, onSubmit, testIDPrefix = 'item',
}: {
  initial: Partial<ItemInput>;
  submitLabel: string;
  onSubmit: (v: ItemInput) => Promise<void>;
  testIDPrefix?: string;
}) {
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
      const ref = await api.shelfLife(category, zone);
      if (ref.suggestedExpiryDate) {
        setExpiryDate(ref.suggestedExpiryDate);
        setSource('reference');
        setRefNote(`Reference: about ${ref.days} day(s) for ${CATEGORY_LABEL[category].toLowerCase()} in the ${ZONE_LABEL[zone].toLowerCase()}. ${ref.note}`);
      } else {
        setRefNote(`No storage reference for ${CATEGORY_LABEL[category].toLowerCase()} in the ${ZONE_LABEL[zone].toLowerCase()}. Please enter the date yourself.`);
      }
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
    if (!name.trim()) e.name = 'Enter a name';
    if (!isIsoDate(expiryDate)) e.expiryDate = 'Enter a date as YYYY-MM-DD';
    if (!unit.trim()) e.unit = 'Enter a unit';
    if (quantity <= 0) e.quantity = 'Quantity must be more than 0';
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
      {initial.barcode ? <P muted>Barcode {initial.barcode}{initial.brand ? ` · ${initial.brand}` : ''}</P> : null}
      <Field testID={`${testIDPrefix}-name`} label="Name" value={name} onChangeText={setName} placeholder="e.g. Milk" error={errors.name} />

      <View className="gap-2">
        <Text className="text-sm font-medium text-ink-muted">Category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          {CATEGORIES.map((c) => (
            <Chip key={c} testID={`cat-${c}`} label={CATEGORY_LABEL[c]} selected={category === c} onPress={() => setCategory(c)} />
          ))}
        </ScrollView>
      </View>

      <View className="gap-2">
        <Text className="text-sm font-medium text-ink-muted">Storage</Text>
        <ChipRow>
          {ZONES.map((z) => (
            <Chip key={z} testID={`zone-${z}`} label={ZONE_LABEL[z]} selected={zone === z} onPress={() => setZone(z)} />
          ))}
        </ChipRow>
      </View>

      <View className="flex-row items-end gap-4">
        <View className="gap-1">
          <Text className="text-sm font-medium text-ink-muted">Quantity</Text>
          <Stepper testID={`${testIDPrefix}-qty`} value={quantity} onChange={setQuantity} step={quantity < 1 || !Number.isInteger(quantity) ? 0.5 : 1} min={0.5} />
          {errors.quantity ? <Text className="text-sm text-expired">{errors.quantity}</Text> : null}
        </View>
        <View className="flex-1">
          <Field testID={`${testIDPrefix}-unit`} label="Unit" value={unit} onChangeText={setUnit} placeholder="pcs, g, L" error={errors.unit} />
        </View>
      </View>

      <View className="gap-2">
        <Field
          testID={`${testIDPrefix}-expiry`}
          label="Expiry date (YYYY-MM-DD)"
          value={expiryDate}
          onChangeText={(v) => setDate(v)}
          placeholder={today}
          keyboardType="numbers-and-punctuation"
          error={errors.expiryDate}
        />
        {isIsoDate(expiryDate) ? <P muted className="text-sm">{prettyDate(expiryDate)}</P> : null}
        <ChipRow>
          <Chip label="Today" onPress={() => setDate(today, 'manual')} />
          <Chip label="+3 days" onPress={() => setDate(addDaysIso(today, 3), 'manual')} />
          <Chip label="+1 week" onPress={() => setDate(addDaysIso(today, 7), 'manual')} />
          <Chip label="+1 month" onPress={() => setDate(addDaysIso(today, 30), 'manual')} />
        </ChipRow>
        <Button testID={`${testIDPrefix}-use-reference`} title="Suggest from storage reference" variant="secondary" onPress={useReference} loading={refLoading} />
        {refNote ? <Notice>{refNote}</Notice> : null}
        <Text className="text-sm font-medium text-ink-muted">Where does this date come from?</Text>
        <ChipRow>
          {(Object.keys(SOURCE_LABEL) as ExpirySource[]).map((s) => (
            <Chip key={s} label={SOURCE_LABEL[s]} selected={source === s} onPress={() => setSource(s)} />
          ))}
        </ChipRow>
        <P muted className="text-sm">You confirm the final date. Storage references are guidance, not a food-safety guarantee.</P>
      </View>

      {submitError ? <Notice tone="warn">{submitError}</Notice> : null}
      <Button testID={`${testIDPrefix}-save`} title={submitLabel} onPress={submit} loading={saving} />
    </View>
  );
}
