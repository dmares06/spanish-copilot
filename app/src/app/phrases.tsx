import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { compareSpeech, isDue } from '@/lib/progress';
import { usePractice } from '@/lib/selectors';
import { useStore, type SavedPhrase } from '@/lib/store';
import { useSpeaker } from '@/lib/speaker';
import { useVoiceInput } from '@/lib/voice';
import { Body, Button, Card, H1, H2, IconButton, Label, Muted, Notice, Screen } from '@/ui/kit';
import { PhraseRow } from '@/ui/PhraseRow';
import { color, space } from '@/ui/theme';

const PASS = 0.8; // share of the phrase that must be heard to count as said

/** Saved phrases: review the ones that are due by saying them out loud, and browse the rest. */
export default function Phrases() {
  const { state } = useStore();
  const practice = usePractice();
  const mine = useMemo(() => state.phrases.filter((p) => p.language === state.language), [state.phrases, state.language]);
  // The review queue is fixed when the screen opens, so grading a card doesn't reshuffle it.
  const [queue] = useState(() => mine.filter((p) => isDue(p.card)).map((p) => p.text));
  const [position, setPosition] = useState(0);
  const current = mine.find((p) => p.text === queue[position]);
  if (!practice) return null;

  return (
    <Screen>
      <View style={styles.bar}>
        <IconButton icon="‹" label="Back" onPress={() => router.back()} />
        <H1>Phrases</H1>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {current ? (
          <ReviewCard
            key={current.text}
            phrase={current}
            left={queue.length - position}
            locale={practice.country.locale}
            languageCode={practice.language.code}
            byCharacter={practice.byCharacter}
            onNext={() => setPosition((n) => n + 1)}
          />
        ) : (
          <Card>
            <Body style={styles.bold}>{queue.length ? '🎉 Review done for today' : mine.length ? 'Nothing to review right now' : 'No saved phrases yet'}</Body>
            <Muted>
              {mine.length
                ? 'Phrases come back for review just before you would forget them.'
                : 'Tap ☆ next to any phrase in a scene to keep it here. Saved phrases come back for review so they stick.'}
            </Muted>
          </Card>
        )}

        {mine.length > 0 && (
          <View>
            <H2 style={{ marginTop: space.lg }}>
              All saved · {mine.length}
            </H2>
            {mine.map((p) => (
              <PhraseRow key={p.text} phrase={p} locale={practice.country.locale} />
            ))}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

type ReviewProps = { phrase: SavedPhrase; left: number; locale: string; languageCode: string; byCharacter: boolean; onNext: () => void };

/** Shows the meaning; the learner says the phrase; we show which parts were heard. */
function ReviewCard({ phrase, left, locale, languageCode, byCharacter, onNext }: ReviewProps) {
  const speak = useSpeaker();
  const { gradePhrase } = useStore();
  const [result, setResult] = useState<ReturnType<typeof compareSpeech> | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const heard = useCallback(
    (text: string) => {
      if (!text) return setNote("Didn't catch that. Try again.");
      setNote(null);
      setResult(compareSpeech(phrase.text, text, byCharacter));
      setRevealed(true);
    },
    [phrase.text, byCharacter],
  );
  const voice = useVoiceInput(languageCode, heard, setNote);

  const grade = (knewIt: boolean) => {
    gradePhrase(phrase.text, knewIt);
    onNext();
  };

  return (
    <Card style={styles.review}>
      <Label>{left} to review · how do you say…</Label>
      <Text style={styles.prompt}>{phrase.translation}</Text>

      {revealed && (
        <View style={styles.answer}>
          {result ? (
            <Text style={styles.target} accessibilityLabel={phrase.text}>
              {result.units.map((u, i) => (
                <Text key={i} style={{ color: u.heard ? color.good : color.bad }}>
                  {u.unit}
                  {byCharacter ? '' : ' '}
                </Text>
              ))}
            </Text>
          ) : (
            <Text style={styles.target}>{phrase.text}</Text>
          )}
          {phrase.romanization ? <Muted style={{ fontStyle: 'italic' }}>{phrase.romanization}</Muted> : null}
          {result && <Muted>{result.score >= PASS ? 'Clear. Every part was understood.' : 'Green was understood. Listen and try the red parts again.'}</Muted>}
          <Button kind="ghost" title="🔊 Hear it" disabled={voice.state !== 'idle'} onPress={() => speak(phrase.text)} style={styles.hear} />
        </View>
      )}

      {note && <Notice text={note} />}

      <Button
        title={voice.state === 'recording' ? '■ Tap when done' : voice.state === 'transcribing' ? 'Listening…' : revealed ? '🎙️ Say it again' : '🎙️ Say it'}
        loading={voice.state === 'transcribing' || voice.state === 'starting'}
        kind={revealed ? 'secondary' : 'primary'}
        onPress={async () => {
          if (voice.state !== 'recording') return voice.start();
          const text = await voice.finish();
          if (text !== null) heard(text);
        }}
      />
      {revealed ? (
        <View style={styles.grades}>
          <Button title="Missed it" kind="secondary" onPress={() => grade(false)} style={{ flex: 1 }} />
          <Button title="Got it" onPress={() => grade(true)} style={{ flex: 1 }} />
        </View>
      ) : (
        <Button title="Show answer" kind="ghost" onPress={() => setRevealed(true)} />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  content: { padding: space.lg, paddingBottom: space.xxl },
  bold: { fontWeight: '800', marginBottom: space.xs },
  review: { gap: space.md },
  prompt: { fontSize: 24, fontWeight: '800', color: color.ink },
  answer: { gap: space.xs, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: color.line },
  target: { fontSize: 22, fontWeight: '800', color: color.ink },
  hear: { alignSelf: 'flex-start', paddingHorizontal: 0, minHeight: 40 },
  grades: { flexDirection: 'row', gap: space.md },
});
