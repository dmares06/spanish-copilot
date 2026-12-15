import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAccount } from '@/lib/account';
import { useCatalog } from '@/lib/catalog';
import { usePractice } from '@/lib/selectors';
import { useStore } from '@/lib/store';
import type { Phrase } from '@/lib/types';
import { chooseVoice, say, sayNaturally } from '@/lib/voice';

import { IconButton } from './kit';
import { color, radius, space } from './theme';

type Props = {
  phrase: Phrase;
  locale: string;
  rate?: number;
  example?: string; // a sentence using the phrase
  selected?: boolean;
  onSelect?: () => void; // makes the row selectable by tapping the words
  hideMeaning?: boolean; // immersion: show the phrase without its English meaning
};

/** A phrase with its meaning, a button to hear it, and a button to keep it for review. */
export function PhraseRow({ phrase, locale, rate, example, selected, onSelect, hideMeaning }: Props) {
  const { state, savePhrase, removePhrase } = useStore();
  const { catalog } = useCatalog();
  const { account, setVoiceLeft } = useAccount();
  const practice = usePractice();
  const saved = state.phrases.some((p) => p.language === state.language && p.text === phrase.text);

  const hear = () => {
    const pace = rate ?? practice?.level.speech_rate;
    const voice = practice?.language.natural_voice ? chooseVoice(state.voice, undefined, catalog?.voices ?? []) : null;
    if (!voice || account?.voice_left === 0 || !practice) return say(phrase.text, locale, pace);
    sayNaturally(phrase.text, voice, practice.language.code, locale, pace).then((left) => left !== null && setVoiceLeft(left));
  };

  return (
    <View style={[styles.row, selected && styles.selected]}>
      <Pressable
        style={styles.words}
        disabled={!onSelect}
        onPress={onSelect}
        accessibilityRole={onSelect ? 'checkbox' : undefined}
        accessibilityState={onSelect ? { checked: !!selected } : undefined}
        accessibilityLabel={hideMeaning ? phrase.text : `${phrase.text}: ${phrase.translation}`}>
        <Text style={styles.text}>
          {onSelect ? (selected ? '☑ ' : '☐ ') : ''}
          {phrase.text}
        </Text>
        {phrase.romanization ? <Text style={styles.roman}>{phrase.romanization}</Text> : null}
        {hideMeaning ? null : <Text style={styles.meaning}>{phrase.translation}</Text>}
        {example ? <Text style={styles.example}>{example}</Text> : null}
      </Pressable>
      <IconButton icon="🔊" label={`Hear: ${hideMeaning ? phrase.text : phrase.translation}`} onPress={hear} />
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
  selected: { backgroundColor: color.brandSoft, borderRadius: radius.sm, marginHorizontal: -space.sm, paddingHorizontal: space.sm },
  words: { flex: 1 },
  text: { fontSize: 17, fontWeight: '700', color: color.ink },
  roman: { fontSize: 14, color: color.muted, fontStyle: 'italic', marginTop: 2 },
  meaning: { fontSize: 14, color: color.muted, marginTop: 2 },
  example: { fontSize: 14, color: color.ink, marginTop: 4, fontStyle: 'italic' },
});
