import { router } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAccount } from '@/lib/account';
import { weekProgress } from '@/lib/badges';
import { useCatalog } from '@/lib/catalog';
import { dailyIndex, XP } from '@/lib/progress';
import { usePractice } from '@/lib/selectors';
import { sceneKey, useStore } from '@/lib/store';
import { daysUntil, TRIP_SCENE_IDS, tripPace, tripReadiness } from '@/lib/trip';
import type { Scenario } from '@/lib/types';
import { ListeningBreak, PracticeWeek, useToday } from '@/ui/DailyPractice';
import { Body, Button, Card, H1, Label, Muted, Notice, ProgressBar, Screen } from '@/ui/kit';
import { Pip } from '@/ui/Pip';
import { PracticePill } from '@/ui/PracticePill';
import { color, space } from '@/ui/theme';

const DIFFICULTY = ['', 'Easy', 'Medium', 'Hard'];

/** Today: the one conversation to have now, the streak and the trip. Everything else has its own tab. */
export default function Today() {
  const { catalog, error, reload } = useCatalog();
  const { state } = useStore();
  const practice = usePractice();
  const { account } = useAccount();
  const today = useToday();

  if (!catalog || !practice) {
    return (
      <Screen tab style={styles.center}>
        {error ? <Notice text={error} onRetry={reload} /> : <ActivityIndicator color={color.brand} />}
      </Screen>
    );
  }

  const levelIndex = catalog.levels.findIndex((l) => l.id === state.level);
  const levelDifficulty = levelIndex >= 0 ? levelIndex + 1 : 1;
  const daily = catalog.scenarios[dailyIndex(catalog.scenarios.length, today)];
  const starsOf = (s: Scenario) => state.scenes[sceneKey(state.language, s.id)]?.stars ?? 0;

  const readiness = tripReadiness(state.scenes, state.trip?.planId ?? state.language, state.trip?.ids);
  const tripDays = state.trip ? daysUntil(state.trip.date) : null;
  const nextTripScene = state.trip && readiness.nextId ? catalog.scenarios.find((s) => s.id === readiness.nextId) : null;
  const upNext = catalog.scenarios.find((s) => s.difficulty === levelDifficulty && starsOf(s) < 2 && s.id !== daily.id);
  const ids = state.trip?.ids ?? TRIP_SCENE_IDS;
  const replay = state.trip && readiness.done === readiness.total
    ? catalog.scenarios.find((s) => s.id === ids[dailyIndex(ids.length, today)]) : undefined;
  const quickScene = nextTripScene ?? replay ?? upNext ?? daily;
  const attempt = state.trip?.planId ? state.scenes[sceneKey(state.trip.planId, quickScene.id)] : undefined;
  const focus = attempt?.focus === undefined ? undefined : quickScene.goals[attempt.focus];
  const week = weekProgress(state.log.map((entry) => entry.day), today);

  return (
    <Screen tab>
      <ScrollView contentContainerStyle={styles.list}>
        <PracticePill />
        {state.trip ? (
          <View style={{ gap: space.sm }}>
            <H1>{state.trip.destination}</H1>
            <Muted>{practice.language.name} · {tripDays === null ? state.trip.date : tripDays > 0 ? tripDays + (tripDays === 1 ? ' day to go' : ' days to go') : 'On your trip'}</Muted>
            <ProgressBar value={readiness.pct} />
            <Body>{readiness.done} of {readiness.total} {state.trip.planId ? 'ready independently' : 'complete'}</Body>
            <Muted>{tripPace(tripDays, readiness.total - readiness.done)}</Muted>
          </View>
        ) : (
          <Card style={{ gap: space.md }}>
            <H1>Planning a trip?</H1>
            <Body>Bring your itinerary or describe your activities to build a practice plan.</Body>
            <Button title="Plan my trip" onPress={() => router.push('/onboarding')} />
          </Card>
        )}

        <PracticeWeek today={today} />
        <View style={styles.week} accessible accessibilityLabel={`Weekly goal: ${week.done} of ${week.goal} conversations`}>
          <View style={styles.weekRow}>
            <Muted>{week.met ? '✓ Weekly goal reached' : 'This week’s goal'}</Muted>
            <Muted style={styles.bold}>{Math.min(week.done, week.goal)} of {week.goal} conversations</Muted>
          </View>
          <ProgressBar value={Math.min(1, week.done / week.goal)} tone={week.met ? color.good : color.brand} />
        </View>

        <Pip happy={!!replay || state.dailyDone === today} message={focus ? 'Let’s pick up where you got stuck. ' + focus + '.'
          : replay ? 'You’ve handled your whole plan. Try a different answer this time.'
          : attempt && !attempt.independent && attempt.stars >= 2 ? 'You met every goal. Try it again with the translations closed.'
          : state.dailyDone === today ? 'Daily goal complete. A quick listen tomorrow will keep it fresh.'
          : 'I’ll help with tricky words. Tap Word coach in a conversation.'} />
        <Card style={styles.hero}>
          <Label style={{ color: '#FFD9CF' }}>
            {replay ? 'KEEP IT FRESH' : readiness.retry && nextTripScene ? 'ANOTHER TRY' : 'TODAY’S CONVERSATION'} · {DIFFICULTY[quickScene.difficulty]}
          </Label>
          <View style={styles.row}>
            <Text style={styles.heroEmoji}>{quickScene.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>{quickScene.title}</Text>
              <Text style={styles.heroSub} numberOfLines={2}>
                {focus ? 'Try a new way to say it. Replay the reply if you need to.' : quickScene.goals[0] ?? quickScene.intro}
              </Text>
            </View>
          </View>
          <Text style={styles.heroSub}>
            {state.dailyDone === today ? '✓ Daily bonus earned' : 'Meet all goals for +' + XP.daily + ' XP today'}
          </Text>
          <Button
            title={replay ? 'Rehearse again' : nextTripScene ? (readiness.retry ? 'Retry this scene' : 'Practice this scene') : 'Start 2-Min Local Chat'}
            onPress={() => router.push({ pathname: '/scene/[id]', params: { id: quickScene.id } })}
          />
        </Card>
        <ListeningBreak today={today} />

        {state.trip && <>
          <Button title={nextTripScene ? 'View my trip' : 'Review completed conversations'} kind="secondary" onPress={() => router.push('/trip')} />
          <Button title="Add activities or import itinerary" kind="ghost" onPress={() => router.push('/onboarding')} />
        </>}
        {account?.payments && !account.pro && account.first_day && !!account.scenes_left && (
          <Card style={styles.gift}>
            <Body style={styles.bold}>🎁 Welcome gift: {account.scenes_left} free {account.scenes_left === 1 ? 'conversation' : 'conversations'} left today</Body>
            <Muted>On your first day you can try more scenes. After today, one free conversation a day.</Muted>
          </Card>
        )}
        {account?.payments && !account.pro && (
          <Button title={account.scenes_left ? 'Explore the trip pass' : 'Free practice used · View plans'} kind="secondary" onPress={() => router.push('/upgrade')} />
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', padding: space.xl },
  list: { padding: space.lg, paddingBottom: space.xxl, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  week: { gap: space.xs },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  gift: { gap: space.xs, backgroundColor: color.brandSoft, shadowOpacity: 0, elevation: 0 },
  hero: { backgroundColor: color.ink, gap: space.md },
  heroEmoji: { fontSize: 42 },
  heroTitle: { fontSize: 22, fontWeight: '800', color: '#fff' },
  heroSub: { fontSize: 14, lineHeight: 20, color: '#D9CFC4', marginTop: 2 },
  bold: { fontWeight: '800' },
});
