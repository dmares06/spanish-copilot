import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import { useCatalog } from '@/lib/catalog';
import { dailyIndex, dayKey, dayNumber, practiceWeek, streakMessage } from '@/lib/progress';
import { usePractice } from '@/lib/selectors';
import { useStore, type ListeningCard } from '@/lib/store';
import { useSpeaker } from '@/lib/speaker';
import { stopSpeaking } from '@/lib/voice';

import { Body, Button, Card, H2, Label, Muted, tap } from './kit';
import { color, space } from './theme';

export function useToday() {
  const [today, setToday] = useState(dayKey);
  useEffect(() => {
    const refresh = () => setToday(dayKey());
    const sub = AppState.addEventListener('change', refresh);
    const timer = setInterval(refresh, 60000);
    return () => { clearInterval(timer); sub.remove(); };
  }, []);
  return today;
}

export function PracticeWeek({ today }: { today: string }) {
  const { state } = useStore();
  const { count, practicedToday, protectedToday } = streakMessage(state.streak, today);
  const days = practiceWeek(state.streak, today);
  const rest = protectedToday ? days[5].number : state.streak.restDay ? dayNumber(state.streak.restDay) : null;
  const title = count ? count + '-day streak' : 'Your practice week';
  const hint = protectedToday ? 'Rest day used' : practicedToday ? 'Done today' : 'Practice today';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title + ', ' + days.filter(d => d.practiced).length + ' of the last 7 days. View progress and reminders'}
      onPress={() => { tap(); router.push('/progress'); }} style={styles.week}>
      <View style={styles.row}>
        <Body style={styles.strong}>{title}</Body>
        <Muted>{hint} ›</Muted>
      </View>
      <View style={styles.row}>
        {days.map(({ weekday, practiced, number }, i) => (
          <View key={number} style={[styles.stamp, i === 6 && styles.today, practiced && styles.filled]}>
            <Text style={[styles.letter, practiced && styles.white]}>{practiced ? '✓' : number === rest ? '☾' : 'SMTWTFS'[weekday]}</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

export function ListeningBreak({ today }: { today: string }) {
  const { state } = useStore();
  const { catalog } = useCatalog();
  const practice = usePractice();
  const scope = state.trip?.planId ?? state.language + ':' + state.country;
  const deck = state.listening.filter(c => c.scope === scope && c.day < today && (!state.trip?.ids || state.trip.ids.includes(c.id)));
  const card = deck[dailyIndex(deck.length, today)];
  const scene = catalog?.scenarios.find(s => s.id === card?.id);
  if (!card || !scene || !practice) return null;
  return <Listen key={[scope, today, card.id].join(':')} card={card} title={scene.title} locale={practice.country.locale} rate={practice.level.speech_rate} />;
}

function Listen({ card, title, locale, rate }: { card: ListeningCard; title: string; locale: string; rate: number }) {
  const [step, setStep] = useState(0);
  const { earn } = useStore();
  const speak = useSpeaker();
  const play = () => {
    speak(card.line.text, { rate });
    if (!step) setStep(1);
  };
  return (
    <Card style={styles.exercise}>
      <Label>30-second listening practice</Label>
      <H2>{title}</H2>
      <Muted>Listen and answer out loud. No microphone needed.</Muted>
      {step >= 2 && <>
        <Body>{card.line.text}</Body>
        {!!card.line.romanization && <Muted>{card.line.romanization}</Muted>}
        <Body style={styles.strong}>{card.line.translation}</Body>
      </>}
      <Button kind="secondary" title={step ? 'Hear it again' : 'Listen now'} onPress={play} />
      {step === 1 && <Button kind="ghost" title="Show meaning" onPress={() => setStep(2)} />}
      {step === 2 && <Button title="Finish listening practice" onPress={() => { stopSpeaking(); earn(0); setStep(3); }} />}
      {step === 3 && <Body>✓ Today’s practice is logged. Try the full conversation when you have time.</Body>}
    </Card>
  );
}

const styles = StyleSheet.create({
  week: { gap: space.sm, paddingVertical: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stamp: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.line },
  today: { borderWidth: 2, borderColor: color.brand, backgroundColor: color.card },
  filled: { backgroundColor: '#147454', borderColor: '#147454' },
  letter: { color: color.ink, fontSize: 13, fontWeight: '700' },
  white: { color: color.card },
  strong: { fontWeight: '800' },
  exercise: { gap: space.sm, backgroundColor: color.card },
});
