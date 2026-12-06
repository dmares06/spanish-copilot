import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ensureSession } from '@/lib/auth';
import { CatalogProvider } from '@/lib/catalog';
import { StoreProvider } from '@/lib/store';
import { color } from '@/ui/theme';

export default function RootLayout() {
  useEffect(() => {
    ensureSession().catch(() => {}); // offline at launch: API calls will explain what's wrong
  }, []);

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
