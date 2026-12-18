import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, DemoAiBanner, Empty, ErrorBox, Loading, Notice, P, Screen } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { drafts } from '../../src/lib/drafts';
import type { RecipeResponse } from '../../src/lib/types';

export default function Results() {
  const [data, setData] = useState<RecipeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const run = useCallback(async () => {
    if (!drafts.recipeRequest) return setError('Choose ingredients first.');
    setLoading(true);
    setError(null);
    try {
      const res = await api.generateRecipes({ ...drafts.recipeRequest, count: 3 });
      drafts.recipeResults = res;
      setData(res);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    run();
  }, [run]);

  return (
    <Screen>
      {loading ? <Loading label="Asking the recipe assistant… this can take a few seconds" /> : null}
      {error ? <ErrorBox message={error} onRetry={run} /> : null}
      {data ? (
        <>
          <DemoAiBanner source={data.source} />
          {data.addedExpiring?.length ? <Notice>Also using your items expiring soon: {data.addedExpiring.join(', ')}</Notice> : null}
          {data.excludedExpired.length ? <Notice tone="warn">Not used because expired: {data.excludedExpired.join(', ')}</Notice> : null}
          {data.excludedConflicts?.length ? <Notice tone="warn">Not used because they conflict with your allergies or diet: {data.excludedConflicts.join(', ')}</Notice> : null}
          {data.recipes.length === 0 ? (
            <Empty title="No suitable recipes this time" body={data.rejectedCount ? 'Some ideas were removed because they did not fit your dietary settings.' : 'Try selecting different ingredients.'} action={<Button title="Try again" onPress={run} />} />
          ) : null}
          {data.recipes.map((r) => (
            <Card
              key={r.id}
              testID={`recipe-${r.title}`}
              onPress={() => {
                drafts.openRecipe = { recipe: r };
                router.push('/recipes/detail');
              }}
              className="gap-1"
            >
              <Text className="text-lg font-semibold text-ink">{r.title}</Text>
              <Text className="text-brand-dark">{r.rationale}</Text>
              <Text className="text-sm text-ink-muted">{r.estimatedMinutes} min · {r.ingredients.length} ingredients · {r.missingIngredients.length} to buy</Text>
              {r.usesExpiring.length ? <Text className="text-sm text-soon">Uses expiring: {r.usesExpiring.join(', ')}</Text> : null}
              {r.needsVerification ? <Text className="text-sm font-semibold text-soon">Please verify ingredients for your diet</Text> : null}
            </Card>
          ))}
          {data.rejectedCount > 0 && data.recipes.length > 0 ? <P muted className="text-sm">{data.rejectedCount} idea(s) were hidden because they conflicted with your allergies or diet.</P> : null}
          <P muted className="text-sm">{data.disclaimer}</P>
          <View className="h-2" />
          <Button title="Generate different ideas" variant="secondary" onPress={run} />
        </>
      ) : null}
    </Screen>
  );
}
