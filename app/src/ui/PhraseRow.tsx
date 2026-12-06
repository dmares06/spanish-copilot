import { StyleSheet, Text, View } from 'react-native';

import { useStore } from '@/lib/store';
import type { Phrase } from '@/lib/types';
import { say } from '@/lib/voice';

import { IconButton } from './kit';
import { color, space } from './theme';

/** A phrase with its meaning, a button to hear it, and a button to keep it for review. */
export function PhraseRow({ phrase, locale, rate, onUse }: { phrase: Phrase; locale: string; rate?: number; onUse?: () => void }) {
  const { state, savePhrase, removePhrase } = useStore();
  const saved = state.phrases.some((p) => p.language === state.language && p.text === phrase.text);

  return (
    <View style={styles.row}>
      <View style={styles.words}>
        <Text style={styles.text}>{phrase.text}</Text>
        {phrase.romanization ? <Text style={styles.roman}>{phrase.romanization}</Text> : null}
        <Text style={styles.meaning}>{phrase.translation}</Text>
      </View>
      <IconButton icon="🔊" label={`Hear: ${phrase.translation}`} onPress={() => (say(phrase.text, locale, rate), onUse?.())} />
      <IconButton
        icon={saved ? '★' : '☆'}
        label={saved ? 'Remove from saved phrases' : 'Save phrase'}
        onPress={() => (saved ? removePhrase(phrase.text) : savePhrase(phrase))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: color.line },
  words: { flex: 1 },
  text: { fontSize: 17, fontWeight: '700', color: color.ink },
  roman: { fontSize: 14, color: color.muted, fontStyle: 'italic', marginTop: 2 },
  meaning: { fontSize: 14, color: color.muted, marginTop: 2 },
});
