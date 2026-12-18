import { router, useLocalSearchParams } from 'expo-router';
import { ItemForm } from '../../src/components/ItemForm';
import { Screen } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { reminderSettings, useProfile } from '../../src/lib/profile';
import { CATEGORIES, type Category } from '../../src/lib/types';
import { syncItem } from '../../src/notifications/scheduler';

export default function NewItem() {
  const p = useLocalSearchParams<{ name?: string; category?: string; brand?: string; barcode?: string }>();
  const { profile } = useProfile();
  const category = CATEGORIES.includes(p.category as Category) ? (p.category as Category) : undefined;
  return (
    <Screen>
      <ItemForm
        initial={{ name: p.name, category, brand: p.brand, barcode: p.barcode }}
        submitLabel="Confirm & save"
        onSubmit={async (v) => {
          const item = await api.createItem(v);
          await syncItem(item, reminderSettings(profile)).catch(() => undefined);
          router.dismissTo('/(tabs)/inventory');
        }}
      />
    </Screen>
  );
}
