import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Button, ChipRow, Chip, H2, Notice, P, Screen } from '../../src/components/ui';
import { ALLERGEN_LABEL, DIET_LABEL } from '../../src/lib/labels';
import { useProfile } from '../../src/lib/profile';
import { ALLERGENS, DIETS, type Allergen, type Diet } from '../../src/lib/types';

export default function DietSettings() {
  const { onboarding } = useLocalSearchParams<{ onboarding?: string }>();
  const { profile, save, loaded } = useProfile();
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
      {onboarding ? <P>Tell us what to avoid. Recipe ideas will follow these settings. You can change them later.</P> : null}
      <H2>Allergies and intolerances</H2>
      <ChipRow>
        {ALLERGENS.map((a) => <Chip key={a} testID={`allergy-${a}`} label={ALLERGEN_LABEL[a]} selected={allergies.includes(a)} onPress={() => setAllergies((l) => toggle(l, a))} />)}
      </ChipRow>
      <H2>Diet</H2>
      <ChipRow>
        {DIETS.map((d) => <Chip key={d} testID={`diet-${d}`} label={DIET_LABEL[d]} selected={diets.includes(d)} onPress={() => setDiets((l) => toggle(l, d))} />)}
      </ChipRow>
      <Notice>Recipes that clearly conflict with these settings are removed. Ingredients we cannot check are marked “please verify”. Always read product labels.</Notice>
      {error ? <Notice tone="warn">{error}</Notice> : null}
      <Button testID="diet-save" title="Save preferences" onPress={submit} loading={busy || !loaded} />
      {onboarding ? <Button title="Skip for now" variant="ghost" onPress={done} /> : null}
    </Screen>
  );
}
