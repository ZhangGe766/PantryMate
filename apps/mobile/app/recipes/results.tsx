import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, DemoAiBanner, Empty, ErrorBox, Loading, Notice, P, Screen } from '../../src/components/ui';
import { useI18n } from '../../src/i18n';
import { api } from '../../src/lib/api';
import { drafts } from '../../src/lib/drafts';
import type { RecipeResponse } from '../../src/lib/types';

export default function Results() {
  const { t, list } = useI18n();
  const rt = t.recipes;
  const [data, setData] = useState<RecipeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const run = useCallback(async () => {
    if (!drafts.recipeRequest) return setError(rt.chooseFirst);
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
      {loading ? <Loading label={rt.asking} /> : null}
      {error ? <ErrorBox message={error} onRetry={run} /> : null}
      {data ? (
        <>
          <DemoAiBanner source={data.source} />
          {data.addedExpiring?.length ? <Notice>{rt.addedExpiring(list(data.addedExpiring))}</Notice> : null}
          {data.excludedExpired.length ? <Notice tone="warn">{rt.excludedExpired(list(data.excludedExpired))}</Notice> : null}
          {data.excludedConflicts?.length ? <Notice tone="warn">{rt.excludedConflicts(list(data.excludedConflicts))}</Notice> : null}
          {data.recipes.length === 0 ? (
            <Empty title={rt.noneTitle} body={data.rejectedCount ? rt.noneRejected : rt.noneTry} action={<Button title={t.common.tryAgain} onPress={run} />} />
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
              <Text className="text-sm text-ink-muted">{rt.cardMeta(r.estimatedMinutes, r.ingredients.length, r.missingIngredients.length)}</Text>
              {r.usesExpiring.length ? <Text className="text-sm text-soon">{rt.usesExpiring(list(r.usesExpiring))}</Text> : null}
              {r.needsVerification ? <Text className="text-sm font-semibold text-soon">{rt.verifyDiet}</Text> : null}
            </Card>
          ))}
          {data.rejectedCount > 0 && data.recipes.length > 0 ? <P muted className="text-sm">{rt.hidden(data.rejectedCount)}</P> : null}
          <P muted className="text-sm">{t.safety.recipeDisclaimer}</P>
          <View className="h-2" />
          <Button title={rt.different} variant="secondary" onPress={run} />
        </>
      ) : null}
    </Screen>
  );
}
