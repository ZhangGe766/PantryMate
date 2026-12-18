import '../global.css';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../src/lib/auth';
import { ProfileProvider } from '../src/lib/profile';
import { configureNotifications } from '../src/notifications/scheduler';

configureNotifications();

export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ProfileProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerTintColor: '#1F5A38', headerTitleStyle: { fontWeight: '600' }, contentStyle: { backgroundColor: '#fff' } }}>
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="welcome" options={{ headerShown: false }} />
            <Stack.Screen name="login" options={{ title: 'Log in' }} />
            <Stack.Screen name="register" options={{ title: 'Create account' }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="item/new" options={{ title: 'Add item' }} />
            <Stack.Screen name="item/[id]" options={{ title: 'Item' }} />
            <Stack.Screen name="scan/barcode" options={{ title: 'Scan barcode' }} />
            <Stack.Screen name="scan/photo" options={{ title: 'Recognise ingredients' }} />
            <Stack.Screen name="scan/confirm" options={{ title: 'Review ingredients' }} />
            <Stack.Screen name="recipes/results" options={{ title: 'Recipe ideas' }} />
            <Stack.Screen name="recipes/detail" options={{ title: 'Recipe' }} />
            <Stack.Screen name="recipes/favorites" options={{ title: 'Saved recipes' }} />
            <Stack.Screen name="settings/diet" options={{ title: 'Dietary preferences' }} />
            <Stack.Screen name="settings/notifications" options={{ title: 'Reminders' }} />
            <Stack.Screen name="settings/poc" options={{ title: 'Device checks (PoC)' }} />
          </Stack>
        </ProfileProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
