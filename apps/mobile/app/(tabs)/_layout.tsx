import { Redirect, Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useAuth } from '../../src/lib/auth';

type Names = SymbolViewProps['name'];
const icon = (name: Names) =>
  function TabIcon({ color }: { color: SymbolViewProps['tintColor'] }) {
    return <SymbolView name={name} tintColor={color} size={24} />;
  };

export default function TabLayout() {
  const { session, loading } = useAuth();
  if (!loading && !session) return <Redirect href="/welcome" />;
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: '#2F7D4F', headerTintColor: '#1F5A38' }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon({ ios: 'house', android: 'home', web: 'home' }) }} />
      <Tabs.Screen name="inventory" options={{ title: 'Inventory', tabBarIcon: icon({ ios: 'list.bullet', android: 'list', web: 'list' }) }} />
      <Tabs.Screen name="add" options={{ title: 'Add', tabBarIcon: icon({ ios: 'plus.circle', android: 'add_circle', web: 'add_circle' }) }} />
      <Tabs.Screen name="recipes" options={{ title: 'Recipes', tabBarIcon: icon({ ios: 'fork.knife', android: 'restaurant', web: 'restaurant' }) }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon({ ios: 'person.crop.circle', android: 'person', web: 'person' }) }} />
    </Tabs>
  );
}
