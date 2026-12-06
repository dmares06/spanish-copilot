import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { CatalogProvider } from '@/lib/catalog';
import { StoreProvider } from '@/lib/store';
import { color } from '@/ui/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <CatalogProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }} />
        </CatalogProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
