import { router } from 'expo-router';
import { Text } from 'react-native';
import { Card, Empty, ErrorBox, Loading, Screen } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { drafts } from '../../src/lib/drafts';
import { useLoad } from '../../src/lib/useLoad';

export default function Favorites() {
  const { data, error, loading, reload } = useLoad(() => api.listSaved());
  return (
    <Screen>
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && loading ? <Loading /> : null}
      {data && data.items.length === 0 ? <Empty title="No saved recipes yet" body="Tap “Save recipe” on any recipe to keep it here." /> : null}
      {data?.items.map((s) => (
        <Card
          key={s.id}
          testID={`saved-${s.recipe.title}`}
          onPress={() => {
            drafts.openRecipe = { recipe: s.recipe, savedId: s.id };
            router.push('/recipes/detail');
          }}
        >
          <Text className="text-lg font-semibold text-ink">{s.recipe.title}</Text>
          <Text className="text-ink-muted">{s.recipe.rationale}</Text>
        </Card>
      ))}
    </Screen>
  );
}
