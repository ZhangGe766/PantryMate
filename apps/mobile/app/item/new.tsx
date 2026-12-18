import { router, useLocalSearchParams } from 'expo-router';
import { ItemForm } from '../../src/components/ItemForm';
import { Notice, Screen } from '../../src/components/ui';
import { api } from '../../src/lib/api';
import { reminderSettings, useProfile } from '../../src/lib/profile';
import { CATEGORIES, ZONES, type Category, type Zone } from '../../src/lib/types';

import { remindersForNewItem } from '../../src/notifications/scheduler';
import { useI18n } from '../../src/i18n';


export default function NewItem() {
  const p = useLocalSearchParams<{ name?: string; category?: string; brand?: string; barcode?: string; zone?: string; unit?: string; source?: string }>();
  const { profile, refreshPermission } = useProfile();
  const { t } = useI18n();
  const category = CATEGORIES.includes(p.category as Category) ? (p.category as Category) : undefined;
  const zone = ZONES.includes(p.zone as Zone) ? (p.zone as Zone) : undefined;
  const note = p.source === 'my_items' ? t.itemForm.filledMine : p.source === 'cache' || p.source === 'openfoodfacts' ? t.itemForm.filledOff : undefined;
  return (
    <Screen>
      {note ? <Notice>{note}</Notice> : null}
      <ItemForm
        initial={{ name: p.name, category, zone, unit: p.unit || undefined, brand: p.brand || undefined, barcode: p.barcode || undefined }}
        submitLabel={t.itemForm.save}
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
