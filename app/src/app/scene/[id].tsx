import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Alert, Platform, StyleSheet, View } from 'react-native';

import { useCatalog } from '@/lib/catalog';
import { usePractice } from '@/lib/selectors';
import type { Catalog, Phrase } from '@/lib/types';
import { Briefing } from '@/scene/Briefing';
import { Conversation } from '@/scene/Conversation';
import { Results } from '@/scene/Results';
import { useScene } from '@/scene/useScene';
import { Body, Button, H2, IconButton, Muted, Notice, Screen } from '@/ui/kit';
import { color, space } from '@/ui/theme';

type Practice = NonNullable<ReturnType<typeof usePractice>>;

export default function SceneScreen() {
  const { catalog } = useCatalog();
  const practice = usePractice();
  if (!catalog || !practice) return <Screen style={styles.center}><ActivityIndicator color={color.brand} /></Screen>;
  return <Scene catalog={catalog} practice={practice} />;
}

function Scene({ catalog, practice }: { catalog: Catalog; practice: Practice }) {
  // `custom` is the learner's own situation; `words` is a JSON list of chosen words from the word bank.
  const params = useLocalSearchParams<{ id: string; custom?: string; words?: string }>();
  const scenarioIndex = catalog.scenarios.findIndex((s) => s.id === params.id);
  const scenario = catalog.scenarios[scenarioIndex] ?? null;
  const custom = scenario ? '' : (params.custom ?? '').slice(0, 600);
  const words = useMemo(() => parseWords(params.words), [params.words]);
  const session = useScene({ scenario, custom, words, scenarioIndex, scenarioCount: catalog.scenarios.length, ...practice });
  const title = scenario?.title ?? (words.length ? 'Your words in action' : 'Your situation');
  const { phase, error, needsUpgrade, load, finish, messages } = session;

  const leave = () => {
    const spoke = messages.some((m) => m.role === 'user');
    if (phase !== 'talking' || !spoke) return router.back();
    if (Platform.OS === 'web') return finish();
    Alert.alert('Finish this scene?', 'You can see how you did, or keep going.', [
      { text: 'Keep going', style: 'cancel' },
      { text: 'See results', onPress: finish },
    ]);
  };

  return (
    <Screen>
      <View style={styles.bar}>
        <IconButton icon="✕" label="Close" onPress={leave} />
        {phase === 'talking' && (
          <View style={styles.who}>
            <Body style={styles.name} numberOfLines={1}>
              {scenario?.avatar ?? '🙂'} {session.start?.name}
            </Body>
            <Muted numberOfLines={1}>{title}</Muted>
          </View>
        )}
        {phase === 'talking' && <Button kind="ghost" title="Finish" disabled={session.busy || !session.messages.some((m) => m.role === 'user')} onPress={finish} style={styles.finish} />}
      </View>

      {phase === 'loading' && (
        <View style={styles.center}>
          {error && needsUpgrade ? (
            <View style={styles.limit}>
              <Body style={styles.limitEmoji}>🌙</Body>
              <H2 style={styles.centered}>That's today's free practice</H2>
              <Muted style={styles.centered}>{error}</Muted>
              <Button title="See plans" onPress={() => router.replace('/upgrade')} style={styles.wide} />
              <Button title="Back" kind="ghost" onPress={() => router.back()} style={styles.wide} />
            </View>
          ) : error ? (
            <Notice text={error} onRetry={load} />
          ) : (
            <>
              <ActivityIndicator color={color.brand} />
              <Muted style={{ marginTop: space.md }}>Setting the scene in {practice.country.name}…</Muted>
            </>
          )}
        </View>
      )}
      {phase === 'briefing' && <Briefing session={session} scenario={scenario} title={title} country={practice.country} level={practice.level} />}
      {phase === 'talking' && <Conversation session={session} speed={practice.speed} baseRate={practice.baseRate} language={practice.language} country={practice.country} level={practice.level} />}
      {phase === 'results' && <Results session={session} title={title} languageName={practice.language.name} country={practice.country} level={practice.level} />}
    </Screen>
  );
}

/** Reads the `words` route parameter, ignoring anything malformed. */
function parseWords(raw: string | undefined): Phrase[] {
  try {
    const list: unknown = JSON.parse(raw ?? '[]');
    return (Array.isArray(list) ? list : [])
      .filter((w) => typeof w?.text === 'string' && typeof w?.translation === 'string')
      .slice(0, 5)
      .map((w) => ({ text: w.text, translation: w.translation }));
  } catch {
    return [];
  }
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm, minHeight: 60 },
  who: { flex: 1 },
  name: { fontWeight: '800' },
  finish: { paddingHorizontal: space.sm, minHeight: 44 },
  limit: { alignSelf: 'stretch', alignItems: 'center', gap: space.md },
  limitEmoji: { fontSize: 48, lineHeight: 60 },
  centered: { textAlign: 'center' },
  wide: { alignSelf: 'stretch' },
});
