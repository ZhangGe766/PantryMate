import '../global.css';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LocaleProvider, useI18n } from '../src/i18n';
import { AuthProvider } from '../src/lib/auth';
import { ProfileProvider } from '../src/lib/profile';
import { configureNotifications } from '../src/notifications/scheduler';

configureNotifications();

export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  return (
    <LocaleProvider>
      <Screens />
    </LocaleProvider>
  );
}

function Screens() {
  const { t } = useI18n();
  const n = t.nav;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ProfileProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerTintColor: '#1F5A38', headerTitleStyle: { fontWeight: '600' }, contentStyle: { backgroundColor: '#fff' } }}>
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="welcome" options={{ headerShown: false }} />
            <Stack.Screen name="login" options={{ title: n.login }} />
            <Stack.Screen name="register" options={{ title: n.register }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="item/new" options={{ title: n.addItem }} />
            <Stack.Screen name="item/[id]" options={{ title: n.item }} />
            <Stack.Screen name="scan/barcode" options={{ title: n.scanBarcode }} />
            <Stack.Screen name="scan/photo" options={{ title: n.recognise }} />
            <Stack.Screen name="scan/confirm" options={{ title: n.review }} />
            <Stack.Screen name="recipes/results" options={{ title: n.recipeIdeas }} />
            <Stack.Screen name="recipes/detail" options={{ title: n.recipe }} />
            <Stack.Screen name="recipes/favorites" options={{ title: n.savedRecipes }} />
            <Stack.Screen name="settings/diet" options={{ title: n.diet }} />
            <Stack.Screen name="settings/notifications" options={{ title: n.reminders }} />
            <Stack.Screen name="settings/poc" options={{ title: n.poc }} />
            <Stack.Screen name="settings/language" options={{ title: n.language }} />
          </Stack>
        </ProfileProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
