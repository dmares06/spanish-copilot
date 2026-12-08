import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AccountProvider } from '@/lib/account';
import { CatalogProvider } from '@/lib/catalog';
import { StoreProvider } from '@/lib/store';
import { color } from '@/ui/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <CatalogProvider>
          <AccountProvider>
            <StatusBar style="dark" />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }}>
              <Stack.Screen name="upgrade" options={{ presentation: 'modal' }} />
            </Stack>
          </AccountProvider>
        </CatalogProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
