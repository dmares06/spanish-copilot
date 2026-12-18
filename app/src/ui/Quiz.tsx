import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { XP } from '@/lib/progress';
import { useStore } from '@/lib/store';
import type { Phrase } from '@/lib/types';
import { useSpeaker } from '@/lib/speaker';

import { Body, Button, H1, IconButton, Label, Muted, ProgressBar, Screen } from './kit';
import { color, radius, space } from './theme';

const QUESTIONS = 5;
const CHOICES = 4;

function shuffled<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * A short multiple-choice quiz: see the meaning, pick the phrase. Needs at least 3 phrases.
 * Right answers earn XP; missed phrases are saved for review so they come back later.
 */
export function Quiz({ items, locale, onClose }: { items: Phrase[]; locale: string; onClose: () => void }) {
  const { earn, savePhrase } = useStore();
  // Questions and their answer choices are drawn once, when the quiz opens.
  const questions = useMemo(
    () =>
      shuffled(items)
        .slice(0, QUESTIONS)
        .map((answer) => ({ answer, choices: shuffled([answer, ...shuffled(items.filter((p) => p.text !== answer.text)).slice(0, CHOICES - 1)]) })),
    [items],
  );
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [correct, setCorrect] = useState(0);
  const question = questions[index];
  const speak = useSpeaker();

  const pick = (choice: Phrase) => {
    if (picked) return;
    setPicked(choice.text);
    speak(question.answer.text);
    if (choice.text === question.answer.text) {
      setCorrect((n) => n + 1);
      earn(XP.quiz);
    } else {
      savePhrase(question.answer);
    }
  };

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <Screen style={styles.screen}>
        <View style={styles.bar}>
          <IconButton icon="✕" label="Close quiz" onPress={onClose} />
          <View style={{ flex: 1 }}>
            <ProgressBar value={(index + (picked ? 1 : 0)) / questions.length} />
          </View>
        </View>

        {question ? (
          <View style={styles.body}>
            <Label>How do you say…</Label>
            <H1>{question.answer.translation}</H1>
            <View style={styles.choices}>
              {question.choices.map((choice) => {
                const isAnswer = choice.text === question.answer.text;
                const state = !picked ? null : isAnswer ? styles.right : choice.text === picked ? styles.wrong : styles.dim;
                return (
                  <Pressable
                    key={choice.text}
                    accessibilityRole="button"
                    disabled={!!picked}
                    onPress={() => pick(choice)}
                    style={[styles.choice, state]}>
                    <Text style={styles.choiceText}>{choice.text}</Text>
                    {choice.romanization ? <Muted style={{ fontStyle: 'italic' }}>{choice.romanization}</Muted> : null}
                  </Pressable>
                );
              })}
            </View>
            {picked && (
              <>
                <Muted style={styles.feedback}>
                  {picked === question.answer.text ? `Right! +${XP.quiz} XP` : 'Not quite. Saved to your phrases so it comes back.'}
                </Muted>
                <Button title={index + 1 < questions.length ? 'Next' : 'See score'} onPress={() => (setIndex((n) => n + 1), setPicked(null))} />
              </>
            )}
          </View>
        ) : (
          <View style={[styles.body, styles.done]}>
            <Text style={styles.score}>
              {correct}/{questions.length}
            </Text>
            <H1>{correct === questions.length ? 'Perfect!' : correct >= questions.length / 2 ? 'Nice work' : 'Keep at it'}</H1>
            <Body style={{ textAlign: 'center' }}>
              {correct < questions.length ? 'The ones you missed are in your phrases for review.' : `+${correct * XP.quiz} XP`}
            </Body>
            <Button title="Done" onPress={onClose} style={{ alignSelf: 'stretch' }} />
          </View>
        )}
      </Screen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { padding: space.lg },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  body: { flex: 1, gap: space.md, paddingTop: space.xl },
  choices: { gap: space.md, marginTop: space.md },
  choice: { padding: space.lg, borderRadius: radius.md, backgroundColor: color.card, borderWidth: 2, borderColor: color.line },
  choiceText: { fontSize: 19, fontWeight: '700', color: color.ink },
  right: { borderColor: color.good, backgroundColor: color.goodSoft },
  wrong: { borderColor: color.bad, backgroundColor: color.brandSoft },
  dim: { opacity: 0.5 },
  feedback: { textAlign: 'center', fontSize: 15 },
  done: { alignItems: 'center', justifyContent: 'center' },
  score: { fontSize: 64, fontWeight: '800', color: color.brand },
});
