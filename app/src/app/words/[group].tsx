import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { usePractice } from '@/lib/selectors';
import type { Word } from '@/lib/types';
import { Button, H1, IconButton, Muted, Notice, Screen } from '@/ui/kit';
import { PhraseRow } from '@/ui/PhraseRow';
import { Quiz } from '@/ui/Quiz';
import { color, space } from '@/ui/theme';

const MAX_SELECTED = 5; // how many words one conversation can reasonably cover

/** One group of words: hear them, save them, quiz yourself, or pick a few to use in a conversation. */
export default function WordGroupScreen() {
  const { group: groupId } = useLocalSearchParams<{ group: string }>();
  const { catalog } = useCatalog();
  const practice = usePractice();
  const group = catalog?.vocabulary.find((g) => g.id === groupId);
  const [words, setWords] = useState<Word[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [quizzing, setQuizzing] = useState(false);

  const languageCode = practice?.language.code;
  const countryId = practice?.country.id;
  const fetchWords = useCallback(() => {
    if (!groupId || !languageCode || !countryId) return;
    api
      .vocabulary(groupId, languageCode, countryId)
      .then(setWords)
      .catch((e: Error) => setError(e.message));
  }, [groupId, languageCode, countryId]);
  useEffect(fetchWords, [fetchWords]);
  const load = () => (setError(null), fetchWords());

  if (!group || !practice) return null;

  const toggle = (text: string) =>
    setSelected((now) => (now.includes(text) ? now.filter((t) => t !== text) : now.length < MAX_SELECTED ? [...now, text] : now));

  const talk = () => {
    const chosen = (words ?? []).filter((w) => selected.includes(w.text)).map(({ text, translation }) => ({ text, translation }));
    router.push({ pathname: '/scene/[id]', params: { id: 'custom', words: JSON.stringify(chosen) } });
  };

  return (
    <Screen>
      <View style={styles.bar}>
        <IconButton icon="‹" label="Back" onPress={() => router.back()} />
        <H1 style={{ flex: 1 }} numberOfLines={1}>
          {group.emoji} {group.name}
        </H1>
      </View>

      {!words ? (
        <View style={styles.center}>
          {error ? <Notice text={error} onRetry={load} /> : <ActivityIndicator color={color.brand} />}
          {!error && <Muted style={{ marginTop: space.md }}>Getting these words in {practice.language.name}…</Muted>}
        </View>
      ) : (
        <>
          <FlatList
            data={words}
            keyExtractor={(w) => w.text + w.translation}
            contentContainerStyle={styles.list}
            ListHeaderComponent={<Muted>Tap up to {MAX_SELECTED} words to use them in a conversation.</Muted>}
            renderItem={({ item }) => (
              <PhraseRow
                phrase={item}
                example={item.example}
                locale={practice.country.locale}
                selected={selected.includes(item.text)}
                onSelect={() => toggle(item.text)}
              />
            )}
          />
          <View style={styles.footer}>
            <Button title="Quiz me" kind="secondary" onPress={() => setQuizzing(true)} style={{ flex: 1 }} />
            <Button
              title={selected.length ? `Talk with ${selected.length} word${selected.length > 1 ? 's' : ''}` : 'Pick words to talk'}
              disabled={!selected.length}
              onPress={talk}
              style={{ flex: 1.4 }}
            />
          </View>
          {quizzing && <Quiz items={words} locale={practice.country.locale} onClose={() => setQuizzing(false)} />}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  list: { padding: space.lg, paddingBottom: space.xl },
  footer: { flexDirection: 'row', gap: space.md, padding: space.lg, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.bg },
});
