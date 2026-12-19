import { Stack } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, DemoAiBanner, ErrorBox, FoodCheckNote, H2, Notice, P, Screen } from '../../src/components/ui';
import { useI18n } from '../../src/i18n';
import { api } from '../../src/lib/api';
import { drafts } from '../../src/lib/drafts';

export default function RecipeDetail() {
  const { t, list } = useI18n();
  const rt = t.recipes;
  const open = drafts.openRecipe;
  const [savedId, setSavedId] = useState<string | undefined>(open?.savedId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!open) return <Screen><P>{rt.notFound}</P></Screen>;
  const r = open.recipe;

  async function toggleSave() {
    setBusy(true);
    setError(null);
    try {
      if (savedId) {
        await api.unsaveRecipe(savedId);
        setSavedId(undefined);
      } else {
        setSavedId((await api.saveRecipe(r)).id);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: r.title }} />
      <DemoAiBanner source={r.source} />
      <Text className="text-2xl font-bold text-ink">{r.title}</Text>
      <Text className="text-base text-brand-dark">{r.rationale}</Text>
      <P muted>{rt.meta(r.estimatedMinutes, r.servings)}</P>
      {r.usesInventory.length ? (
        <Text testID="recipe-uses-inventory" className="text-ink">{rt.fromInventory(list(r.usesInventory))}</Text>
      ) : null}
      {r.usesExpiring.length ? <Text className="font-semibold text-soon">{rt.usesExpiring(list(r.usesExpiring))}</Text> : null}
      {r.needsVerification ? (
        <Notice tone="warn">{rt.verifyBefore}{'\n'}{r.verificationNotes.join('\n')}</Notice>
      ) : null}
      <Button testID="recipe-save" title={savedId ? rt.unsave : rt.save} variant={savedId ? 'secondary' : 'primary'} onPress={toggleSave} loading={busy} />
      {error ? <ErrorBox message={error} /> : null}

      <Card className="gap-2">
        <H2>{rt.ingredients}</H2>
        {r.ingredients.map((i) => {
          // fromInventory is decided by the server (ADR-035), not by the AI.
          const fromInv = i.fromInventory;
          const missing = r.missingIngredients.some((m) => m.toLowerCase() === i.name.toLowerCase());
          return (
            <View key={i.name} className="flex-row justify-between gap-2">
              <Text className="flex-1 text-ink">{fromInv ? '✓ ' : missing ? '○ ' : '• '}{i.name}</Text>
              <Text className="text-ink-muted">{i.quantity}</Text>
            </View>
          );
        })}
        <P muted className="text-sm">{rt.legend}</P>
      </Card>

      {r.missingIngredients.length ? (
        <Card className="gap-1">
          <H2>{rt.missing}</H2>
          <Text className="text-ink">{r.missingIngredients.join(', ')}</Text>
        </Card>
      ) : null}

      {r.substitutions.length ? (
        <Card className="gap-1">
          <H2>{rt.swaps}</H2>
          {r.substitutions.map((s) => <Text key={s.ingredient} className="text-ink">{s.ingredient} → {s.substitute}</Text>)}
        </Card>
      ) : null}

      <Card className="gap-2">
        <H2>{rt.steps}</H2>
        {r.steps.map((s, idx) => (
          <View key={idx} className="flex-row gap-2">
            <Text className="font-bold text-brand-dark">{idx + 1}.</Text>
            <Text className="flex-1 text-ink">{s}</Text>
          </View>
        ))}
      </Card>
      <P muted className="text-sm">{t.safety.recipeLabels}</P>
      <FoodCheckNote />
    </Screen>
  );
}
