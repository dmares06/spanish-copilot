import { Redirect, Tabs } from 'expo-router';
import { Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/lib/store';
import { stopSpeaking } from '@/lib/voice';
import { Cheer } from '@/ui/Cheer';
import { color } from '@/ui/theme';

const TABS = [
  { name: 'index', title: 'Today', emoji: '🏠' },
  { name: 'explore', title: 'Explore', emoji: '🧭' },
  { name: 'review', title: 'Review', emoji: '⭐' },
  { name: 'me', title: 'Me', emoji: '🙂' },
] as const;

/** The four places in the app: what to do today, every situation, things to review, and the learner's own page. */
export default function TabsLayout() {
  const { state, ready } = useStore();
  const { bottom } = useSafeAreaInsets();
  if (!ready) return null;
  if (!state.onboarded) return <Redirect href="/onboarding" />;
  return (
    <>
      <Tabs
        screenListeners={{ blur: stopSpeaking }}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: color.bg },
          tabBarActiveTintColor: color.brand,
          tabBarInactiveTintColor: color.muted,
          // Tall enough for an emoji and its label on every platform, plus the phone's home indicator.
          tabBarStyle: { backgroundColor: color.card, borderTopColor: color.line, height: 72 + bottom, paddingTop: 8, paddingBottom: 10 + bottom },
          tabBarLabelStyle: { fontSize: 12, fontWeight: '800' },
        }}>
        {TABS.map(({ name, title, emoji }) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{ title, tabBarIcon: ({ focused }) => <Text style={{ fontSize: 22, lineHeight: 26, opacity: focused ? 1 : 0.5 }}>{emoji}</Text> }}
          />
        ))}
      </Tabs>
      <Cheer />
    </>
  );
}
