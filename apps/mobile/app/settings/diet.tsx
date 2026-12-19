import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Button, ChipRow, Chip, H2, Notice, P, Screen } from '../../src/components/ui';
import { useI18n } from '../../src/i18n';
import { useProfile } from '../../src/lib/profile';
import { ALLERGENS, DIETS, type Allergen, type Diet } from '../../src/lib/types';

export default function DietSettings() {
  const { onboarding } = useLocalSearchParams<{ onboarding?: string }>();
  const { profile, save, loaded } = useProfile();
  const { t } = useI18n();
  const d = t.dietPage;
  const [allergies, setAllergies] = useState<Allergen[]>(profile.allergies);
  const [diets, setDiets] = useState<Diet[]>(profile.diets);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Copy the server profile into the form once it has loaded; never overwrite the user's taps afterwards.
  useEffect(() => {
    if (loaded) {
      setAllergies(profile.allergies);
      setDiets(profile.diets);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const done = () => (onboarding ? router.replace('/(tabs)') : router.back());

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await save({ allergies, diets });
      done();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      {onboarding ? <P>{d.onboarding}</P> : null}
      <H2>{d.allergies}</H2>
      <ChipRow>
        {ALLERGENS.map((a) => <Chip key={a} testID={`allergy-${a}`} label={t.allergen[a]} selected={allergies.includes(a)} onPress={() => setAllergies((l) => toggle(l, a))} />)}
      </ChipRow>
      <H2>{d.diet}</H2>
      <ChipRow>
        {DIETS.map((x) => <Chip key={x} testID={`diet-${x}`} label={t.diet[x]} selected={diets.includes(x)} onPress={() => setDiets((l) => toggle(l, x))} />)}
      </ChipRow>
      <Notice>{d.notice}</Notice>
      {error ? <Notice tone="warn">{error}</Notice> : null}
      <Button testID="diet-save" title={d.save} onPress={submit} loading={busy || !loaded} />
      {onboarding ? <Button title={d.skip} variant="ghost" onPress={done} /> : null}
    </Screen>
  );
}
