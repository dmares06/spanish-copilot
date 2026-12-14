import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Animated, Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { APP_NAME } from '@/lib/app';
import { useCatalog } from '@/lib/catalog';
import { XP } from '@/lib/progress';
import { useStore } from '@/lib/store';
import { tripReadiness } from '@/lib/trip';
import type { Country, Level } from '@/lib/types';
import { Body, Button, Card, H1, H2, Label, Muted, Notice } from '@/ui/kit';
import { Pip } from '@/ui/Pip';
import { PhraseRow } from '@/ui/PhraseRow';
import { Quiz } from '@/ui/Quiz';
import { color, space } from '@/ui/theme';

import type { SceneSession } from './useScene';

const HEADLINE = ['Good start', 'Nice work', 'Well done!', 'Nailed it!'];

/** After the conversation: stars, XP, and honest coaching on what was said. */
type Props = { session: SceneSession; title: string; languageName: string; country: Country; level: Level };

export function Results({ session, title, languageName, country, level }: Props) {
  const { state } = useStore();
  const { catalog } = useCatalog();
  const { outcome, review, start, goals, goalsDone, error, begin } = session;
  const [quizzing, setQuizzing] = useState(false);
  // The quiz draws on the phrases this scene taught: the cheat sheet plus the coach's picks.
  const quizItems = useMemo(() => {
    const all = [...(start?.phrases ?? []), ...(review?.phrases ?? [])];
    return all.filter((p, i) => p.translation && all.findIndex((q) => q.text === p.text) === i);
  }, [start, review]);
  const [pop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, useNativeDriver: true }).start();
  }, [pop]);
  if (!outcome) return null;

  const plan = state.trip && tripReadiness(state.scenes, state.trip.planId ?? state.language, state.trip.ids);
  const next = catalog?.scenarios.find(s => s.id === plan?.nextId);
  const missed = goals.findIndex((_, i) => !goalsDone.includes(i + 1));
  const share = () => {
    const stars = '★'.repeat(outcome.stars) + '☆'.repeat(3 - outcome.stars);
    const message = `${stars} “${title}” in ${languageName} ${country.flag}\nI practiced it out loud with ${APP_NAME}.`;
    Share.share({ message }).catch(() => {}); // dismissed, or sharing isn't available here
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content}>
        <Animated.View style={[styles.hero, { transform: [{ scale: pop }] }]}>
          <Text style={styles.stars} accessibilityLabel={`${outcome.stars} of 3 stars`}>
            {[1, 2, 3].map((n) => (
              <Text key={n} style={{ color: n <= outcome.stars ? color.gold : color.line }}>
                ★
              </Text>
            ))}
          </Text>
          <H1>{session.tripScene ? (outcome.independent ? 'Ready' : missed >= 0 ? 'Learning' : 'Almost ready') : HEADLINE[outcome.stars]}</H1>
          {session.tripScene && !outcome.independent && missed < 0 && (
            <Muted>Try two turns without hints or translations. You can replay the audio as often as you need.</Muted>
          )}
          <Text style={styles.xp}>+{outcome.xp} XP</Text>
          {outcome.isDaily && <Body>Daily bonus included · +{XP.daily} XP</Body>}
          {outcome.stars > 0 && <Button title="Share" kind="ghost" onPress={share} style={styles.share} />}
        </Animated.View>

        {session.tripScene && plan && (
          <Card style={styles.card}>
            <Label>{plan.done} of {plan.total} ready · {state.streak.count}-day streak</Label>
            <Body style={styles.bold}>{next ? 'Up next · ' + next.title : 'You handled every conversation independently.'}</Body>
            <Pip happy={outcome.independent} message={missed >= 0 ? 'Next time, focus on one thing. ' + goals[missed] + '.'
              : outcome.independent ? 'You did that on your own! Tomorrow, try a quick listening round.'
              : 'You met every goal. Try answering twice without opening hints.'} />
            {Platform.OS !== 'web' && state.reminderHour === null &&
              <Button title="Choose a reminder time" kind="ghost" onPress={() => router.push('/progress')} />}
          </Card>
        )}

        {goals.length > 0 && (
          <Card style={styles.card}>
            <Label>Your mission</Label>
            {goals.map((goal, i) => {
              const done = goalsDone.includes(i + 1);
              return (
                <Body key={goal} style={{ color: done ? color.ink : color.muted }}>
                  {done ? '✅' : '⬜'} {goal}
                </Body>
              );
            })}
          </Card>
        )}

        {missed >= 0 && !session.tripScene && (
          <Card style={styles.card}>
            <Label>Focus on this next time</Label>
            <Body>{goals[missed]}</Body>
          </Card>
        )}

        {!review && !error && (
          <View style={styles.loading}>
            <ActivityIndicator color={color.brand} />
            <Muted>Your coach is reading the conversation…</Muted>
          </View>
        )}
        {error && !review && <Notice text={`Coaching isn't available right now. ${error}`} />}

        {review && (
          <>
            {review.summary ? <Body>{review.summary}</Body> : null}
            {review.went_well.length > 0 && (
              <Card style={styles.card}>
                <Label>What went well</Label>
                {review.went_well.map((line) => (
                  <Body key={line}>👍 {line}</Body>
                ))}
              </Card>
            )}
            {review.improve.length > 0 && (
              <Card style={styles.card}>
                <Label>Say it better next time</Label>
                {review.improve.map((fix) => (
                  <View key={fix.better} style={styles.fix}>
                    {fix.said ? <Muted style={styles.said}>{fix.said}</Muted> : null}
                    <Body style={styles.better}>{fix.better}</Body>
                    {fix.why ? <Muted>{fix.why}</Muted> : null}
                  </View>
                ))}
              </Card>
            )}
            {review.phrases.length > 0 && (
              <View>
                <H2>Worth keeping</H2>
                {review.phrases.map((p) => (
                  <PhraseRow key={p.text} phrase={p} locale={country.locale} rate={level.speech_rate} />
                ))}
              </View>
            )}
          </>
        )}
        {review && quizItems.length >= 3 && (
          <Card style={styles.quiz} onPress={() => setQuizzing(true)} label="Quick quiz on this scene's phrases">
            <Text style={styles.quizEmoji}>🧠</Text>
            <View style={{ flex: 1 }}>
              <Body style={styles.bold}>Quick quiz</Body>
              <Muted>See what stuck from this scene. Takes a minute.</Muted>
            </View>
          </Card>
        )}
      </ScrollView>
      <View style={styles.footer}>
        <Button title="Try again" kind="secondary" onPress={begin} style={{ flex: 1 }} />
        <Button title="Done" onPress={() => router.back()} style={{ flex: 1 }} />
      </View>
      {quizzing && <Quiz items={quizItems} locale={country.locale} onClose={() => setQuizzing(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.xl, gap: space.lg },
  hero: { alignItems: 'center', gap: space.xs, paddingVertical: space.md },
  stars: { fontSize: 56, letterSpacing: 4 },
  xp: { fontSize: 20, fontWeight: '800', color: color.brand },
  share: { minHeight: 40 },
  card: { gap: space.sm },
  loading: { alignItems: 'center', gap: space.sm, padding: space.lg },
  fix: { gap: 2, paddingVertical: space.xs },
  said: { textDecorationLine: 'line-through' },
  better: { fontWeight: '800', color: color.good },
  quiz: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  quizEmoji: { fontSize: 30 },
  bold: { fontWeight: '800' },
  footer: { flexDirection: 'row', gap: space.md, padding: space.lg, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.bg },
});
