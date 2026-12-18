import { router, useLocalSearchParams } from 'expo-router';
import { ItemForm } from '../../src/components/ItemForm';
import { Notice, Screen } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { reminderSettings, useProfile } from '../../src/lib/profile';
import { CATEGORIES, ZONES, type Category, type Zone } from '../../src/lib/types';

const SOURCE_NOTE: Record<string, string> = {
  my_items: 'Filled from an item you saved before with this barcode. Check the details and set a new expiry date.',
  cache: 'Filled from Open Food Facts. Check the name and category before saving.',
  openfoodfacts: 'Filled from Open Food Facts. Check the name and category before saving.',
};
import { remindersForNewItem } from '../../src/notifications/scheduler';

export default function NewItem() {
  const p = useLocalSearchParams<{ name?: string; category?: string; brand?: string; barcode?: string; zone?: string; unit?: string; source?: string }>();
  const { profile, refreshPermission } = useProfile();
  const category = CATEGORIES.includes(p.category as Category) ? (p.category as Category) : undefined;
  const zone = ZONES.includes(p.zone as Zone) ? (p.zone as Zone) : undefined;
  const note = p.source ? SOURCE_NOTE[p.source] : undefined;
  return (
    <Screen>
      {note ? <Notice>{note}</Notice> : null}
      <ItemForm
        initial={{ name: p.name, category, zone, unit: p.unit || undefined, brand: p.brand || undefined, barcode: p.barcode || undefined }}
        submitLabel="Confirm & save"
        onSubmit={async (v) => {
          const item = await api.createItem(v);
          await remindersForNewItem(item, reminderSettings(profile));
          await refreshPermission();
          router.dismissTo('/(tabs)/inventory');
        }}
      />
    </Screen>
  );
}
