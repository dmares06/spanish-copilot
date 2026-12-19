import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAccount } from '@/lib/account';
import { useCatalog } from '@/lib/catalog';
import { dailyIndex, isDue, RANKS, rankFor, scenesToUnlock, XP } from '@/lib/progress';
import { usePractice } from '@/lib/selectors';
import { sceneKey, useStore } from '@/lib/store';
import { daysUntil, TRIP_SCENE_IDS, tripPace, tripReadiness } from '@/lib/trip';
import type { Category, Scenario } from '@/lib/types';
import { ListeningBreak, PracticeWeek, useToday } from '@/ui/DailyPractice';
import { Body, Button, Card, Chip, H1, H2, Label, Muted, Notice, ProgressBar, Screen, Stars, tap } from '@/ui/kit';
import { Pip } from '@/ui/Pip';
import { color, radius, space, tint, tintInk } from '@/ui/theme';

const DIFFICULTY = ['', 'Easy', 'Medium', 'Hard'];

export default function Home() {
  const { catalog, error, reload } = useCatalog();
  const { state, ready } = useStore();
  const practice = usePractice();
  const { account } = useAccount();
  const today = useToday();
  const [library, setLibrary] = useState(false);
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState<number | null>(null);
  const [custom, setCustom] = useState('');

  const categories = useMemo(() => new Map<string, Category>(catalog?.categories.map((c) => [c.id, c])), [catalog]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, { total: number; done: number }>();
    for (const s of catalog?.scenarios ?? []) {
      const entry = counts.get(s.category) ?? { total: 0, done: 0 };
      entry.total++;
      if ((state.scenes[sceneKey(state.language, s.id)]?.plays ?? 0) > 0) entry.done++;
      counts.set(s.category, entry);
    }
    return counts;
  }, [catalog, state.scenes, state.language]);

  const levelIndex = catalog?.levels.findIndex((l) => l.id === state.level) ?? -1;
  const levelDifficulty = levelIndex >= 0 ? levelIndex + 1 : 1;
  const words = query.trim().toLowerCase();
  const showingScenes = !!categoryId || !!words;
  const scenarios = useMemo(() => {
    if (!showingScenes) return [];
    return (catalog?.scenarios ?? []).filter(
      (s) =>
        (!categoryId || s.category === categoryId) &&
        (!difficulty || s.difficulty === difficulty) &&
        (!words || `${s.title} ${s.character} ${s.intro}`.toLowerCase().includes(words)),
    );
  }, [catalog, showingScenes, categoryId, difficulty, words]);

  if (!ready) return null;
  if (!state.onboarded) return <Redirect href="/onboarding" />;
  if (!catalog || !practice) {
    return (
      <Screen style={styles.center}>
        {error ? <Notice text={error} onRetry={reload} /> : <ActivityIndicator color={color.brand} />}
      </Screen>
    );
  }

  const { rank, next, progress } = rankFor(state.xp);
  const daily = catalog.scenarios[dailyIndex(catalog.scenarios.length, today)];
  const due = state.phrases.filter((p) => p.language === state.language && isDue(p.card)).length;
  const starsOf = (s: Scenario) => state.scenes[sceneKey(state.language, s.id)]?.stars ?? 0;
  const starsById = (id: string) => state.scenes[sceneKey(state.language, id)]?.stars ?? 0;
  const toUnlock = (s: Scenario) => scenesToUnlock(s, catalog.scenarios, starsById, levelDifficulty, state.xp);
  const nextPerk = RANKS.find((r) => r.xp > state.xp && r.perk);

  const readiness = tripReadiness(state.scenes, state.trip?.planId ?? state.language, state.trip?.ids);
  const tripDays = state.trip ? daysUntil(state.trip.date) : null;

  const nextTripScene = state.trip && readiness.nextId ? catalog.scenarios.find((s) => s.id === readiness.nextId) : null;
  const upNext = catalog.scenarios.find((s) => s.difficulty === levelDifficulty && starsOf(s) < 2 && s.id !== daily.id);
  const ids = state.trip?.ids ?? TRIP_SCENE_IDS;
  const replay = state.trip && readiness.done === readiness.total
    ? catalog.scenarios.find(s => s.id === ids[dailyIndex(ids.length, today)]) : undefined;
  const quickScene = nextTripScene ?? replay ?? upNext ?? daily;
  const attempt = state.trip?.planId ? state.scenes[sceneKey(state.trip.planId, quickScene.id)] : undefined;
  const focus = attempt?.focus === undefined ? undefined : quickScene.goals[attempt.focus];
  const activeCategory = categoryId ? categories.get(categoryId) : null;

  const open = (id: string) => router.push({ pathname: '/scene/[id]', params: { id } });
  const openCustom = () => custom.trim() && router.push({ pathname: '/scene/[id]', params: { id: 'custom', custom: custom.trim() } });

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        <View style={styles.topBar}>
          <Card style={[styles.pill, styles.practicePill]} onPress={() => router.push('/practice')} label="Change language, place, and how we talk to you">
            <Text style={styles.pillText} numberOfLines={1}>
              {practice.country.flag} {practice.country.name} · {practice.level.name}
            </Text>
          </Card>
          <Card style={styles.pill} onPress={() => router.push('/settings')} label="Settings">
            <Text style={styles.pillText}>Settings</Text>
          </Card>
        </View>
        {state.trip ? (
          <View style={{gap: space.sm}}>
            <H1>{state.trip.destination}</H1>
            <Muted>{practice.language.name} · {tripDays === null ? state.trip.date : tripDays > 0 ? tripDays + (tripDays === 1 ? ' day to go' : ' days to go') : 'On your trip'}</Muted>
            <ProgressBar value={readiness.pct} />
            <Body>{readiness.done} of {readiness.total} {state.trip.planId ? 'ready independently' : 'complete'}</Body>
            <Muted>{tripPace(tripDays, readiness.total - readiness.done)}</Muted>
          </View>
        ) : (
          <Card style={{gap: space.md}}>
            <H1>Planning a trip?</H1>
            <Body>Bring your itinerary or describe your activities to build a practice plan.</Body>
            <Button title="Plan my trip" onPress={() => router.push('/onboarding')} />
          </Card>
        )}

        <PracticeWeek today={today} />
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
          <Button title={replay ? 'Rehearse again' : nextTripScene ? (readiness.retry ? 'Retry this scene' : 'Practice this scene') : 'Start 2-Min Local Chat'} onPress={() => open(quickScene.id)} />
        </Card>
        <ListeningBreak today={today} />

        {state.trip && <>
          <Button title={nextTripScene ? 'View my trip' : 'Review completed conversations'} kind="secondary" onPress={() => router.push('/trip')} />
          <Button title="Add activities or import itinerary" kind="ghost" onPress={() => router.push('/onboarding')} />
        </>}
        <Card style={styles.free} onPress={() => router.push('/survival')} label="Pocket phrases">
          <Body style={styles.bold}>🗣️  Pocket phrases</Body>
          <Muted>Open to save offline</Muted>
        </Card>
        {account?.payments && !account.pro && account.first_day && !!account.scenes_left && (
          <Card style={styles.free}>
            <Body style={styles.bold}>🎁 Welcome gift: {account.scenes_left} free {account.scenes_left === 1 ? 'conversation' : 'conversations'} left today</Body>
            <Muted>On your first day you can try more scenes. After today, one free conversation a day.</Muted>
          </Card>
        )}
        {account?.payments && !account.pro && (
          <Button title={account.scenes_left ? 'Explore the trip pass' : 'Free practice used · View plans'} kind="secondary" onPress={() => router.push('/upgrade')} />
        )}
        <Button title={state.buddyEnabled ? 'My travel buddy' : 'Practice with a travel buddy'} kind="secondary" onPress={() => router.push('/buddy')} />
        <Button title={library ? 'Close library' : 'More practice options'} kind="ghost" onPress={() => setLibrary(!library)} />
        {library && <>
        {/* Compact Quick Tools */}
        <View style={styles.tools}>
          <Card style={styles.toolCard} onPress={() => router.push('/phrases')} label="Saved phrases">
            <Text style={styles.toolEmoji}>⭐</Text>
            <Body style={styles.toolTitle}>Phrases</Body>
            <Muted style={styles.toolSub}>{due > 0 ? `${due} due` : 'Phrasebook'}</Muted>
          </Card>
          <Card style={styles.toolCard} onPress={() => router.push('/words')} label="The 1,000 most useful words">
            <Text style={styles.toolEmoji}>📖</Text>
            <Body style={styles.toolTitle}>1,000 Words</Body>
            <Muted style={styles.toolSub}>Core bank</Muted>
          </Card>
        </View>

        {/* Browse by Category Grid (or filtered scenes) */}
        <View style={styles.sectionHead}>
          <H1>{activeCategory ? `${activeCategory.emoji} ${activeCategory.name}` : 'Pick a situation'}</H1>
          {activeCategory && (
            <Pressable onPress={() => (tap(), setCategoryId(null), setDifficulty(null))} hitSlop={8} accessibilityRole="button">
              <Text style={styles.freeAction}>‹ All categories</Text>
            </Pressable>
          )}
        </View>

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={`Search ${catalog.scenarios.length} local situations…`}
          placeholderTextColor={color.muted}
          style={styles.input}
          autoCorrect={false}
          clearButtonMode="while-editing"
          accessibilityLabel="Search scenes"
        />

        {!showingScenes ? (
          <View style={styles.catGrid}>
            {catalog.categories.map((c) => {
              const stat = categoryCounts.get(c.id) ?? { total: 0, done: 0 };
              return (
                <Card
                  key={c.id}
                  style={[styles.catCard, { backgroundColor: tint(c.hue, 95) }]}
                  onPress={() => {
                    setCategoryId(c.id);
                    setDifficulty(levelDifficulty);
                  }}
                  label={`${c.name}, ${stat.total} scenes`}>
                  <Text style={styles.catEmoji}>{c.emoji}</Text>
                  <Body style={styles.bold} numberOfLines={1}>
                    {c.name}
                  </Body>
                  <Text style={[styles.catMeta, { color: tintInk(c.hue) }]}>
                    {stat.done > 0 ? `${stat.done}/${stat.total} done` : `${stat.total} scenes`}
                  </Text>
                </Card>
              );
            })}
          </View>
        ) : (
          <>
            <View style={styles.chips}>
              <Chip title="All" selected={difficulty === null} onPress={() => setDifficulty(null)} />
              {DIFFICULTY.slice(1).map((name, index) => (
                <Chip key={name} title={name} selected={difficulty === index + 1} onPress={() => setDifficulty(index + 1)} />
              ))}
            </View>
            <Muted>Situation difficulty. Conversations stay at your {practice.level.name.toLowerCase()} pace.</Muted>
            {scenarios.length === 0 ? (
              <Muted style={styles.empty}>
                {difficulty ? 'No scenes at this difficulty. Try All, or describe your own below.' : 'No scenes match. Try another word, or describe your own below.'}
              </Muted>
            ) : null}
          </>
        )}
        {showingScenes && scenarios.length > 0 && (
          <View style={styles.sceneList}>
            {scenarios.map((item) => {
              const hue = categories.get(item.category)?.hue ?? 20;
              const need = toUnlock(item);
              const record = state.scenes[sceneKey(state.language, item.id)];
              if (need > 0) {
                return (
                  <Card key={item.id} style={[styles.scene, styles.locked]} label={`${item.title}, locked`}>
                    <View style={[styles.sceneIcon, { backgroundColor: color.line }]}>
                      <Text style={styles.sceneEmoji}>🔒</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Body style={styles.bold} numberOfLines={1}>
                        {item.title}
                      </Body>
                      <Muted numberOfLines={2}>
                        Get 2★ on {need} more {DIFFICULTY[item.difficulty - 1].toLowerCase()} {need === 1 ? 'scene' : 'scenes'} here to open
                      </Muted>
                    </View>
                    <Text style={[styles.difficulty, { color: tintInk(hue), backgroundColor: tint(hue, 92) }]}>{DIFFICULTY[item.difficulty]}</Text>
                  </Card>
                );
              }
              return (
                <Card key={item.id} style={styles.scene} onPress={() => open(item.id)} label={`${item.title}, ${DIFFICULTY[item.difficulty]}`}>
                  <View style={[styles.sceneIcon, { backgroundColor: tint(hue) }]}>
                    <Text style={styles.sceneEmoji}>{item.emoji}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Body style={styles.bold} numberOfLines={1}>
                      {item.title}
                    </Body>
                    <Muted numberOfLines={1}>{item.character}</Muted>
                  </View>
                  <View style={styles.sceneMeta}>
                    <Text>
                      <Stars count={starsOf(item)} />
                      {record?.independent ? ' 🎯' : ''}
                      {record?.twist ? ' 🌀' : ''}
                    </Text>
                    <Text style={[styles.difficulty, { color: tintInk(hue), backgroundColor: tint(hue, 92) }]}>{DIFFICULTY[item.difficulty]}</Text>
                  </View>
                </Card>
              );
            })}
          </View>
        )}

        {/* Custom Situation */}
        <Card style={{ gap: space.sm, marginTop: space.sm }}>
          <H2>Got a specific situation coming up?</H2>
          <TextInput
            value={custom}
            onChangeText={setCustom}
            placeholder="e.g. Returning a rental scooter with a scratch"
            placeholderTextColor={color.muted}
            maxLength={600}
            style={styles.input}
            returnKeyType="go"
            onSubmitEditing={openCustom}
            accessibilityLabel="Describe your own situation"
          />
          <Button title="Practice it" kind="secondary" disabled={!custom.trim()} onPress={openCustom} />
        </Card>

        {/* Compact Rank & XP */}
        <Card style={styles.rank}>
          <View style={styles.row}>
            <Text style={styles.rankEmoji}>{rank.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Body style={styles.bold}>{rank.name}</Body>
              <Muted>{next ? `${next.xp - state.xp} XP to ${next.name}` : 'Top rank. Respect.'}</Muted>
            </View>
            <Text style={styles.xp}>{state.xp} XP</Text>
          </View>
          <ProgressBar value={progress} />
          {nextPerk && <Muted>Next unlock at {nextPerk.name}: {nextPerk.perk}</Muted>}
        </Card>
        </>}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', padding: space.xl },
  list: { padding: space.lg, paddingBottom: space.xxl, gap: space.md },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pill: { paddingVertical: space.sm, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, shadowOpacity: 0, elevation: 0 },
  practicePill: { flex: 1, minWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pillText: { fontSize: 15, fontWeight: '800', color: color.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  free: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: color.brandSoft, shadowOpacity: 0, elevation: 0 },
  freeAction: { fontSize: 14, fontWeight: '800', color: color.brand },
  hero: { backgroundColor: color.ink, gap: space.md },
  heroEmoji: { fontSize: 42 },
  heroTitle: { fontSize: 22, fontWeight: '800', color: '#fff' },
  heroSub: { fontSize: 14, lineHeight: 20, color: '#D9CFC4', marginTop: 2 },
  tripCard: { gap: space.sm },
  tripPrompt: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: color.brandSoft, shadowOpacity: 0, elevation: 0 },
  tripEmoji: { fontSize: 28 },
  tools: { flexDirection: 'row', gap: space.sm },
  toolCard: { flex: 1, alignItems: 'center', paddingVertical: space.md, paddingHorizontal: space.sm, gap: 2 },
  toolEmoji: { fontSize: 26, marginBottom: 2 },
  toolTitle: { fontSize: 14, fontWeight: '800', textAlign: 'center' },
  toolSub: { fontSize: 12, textAlign: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xs },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  catCard: { width: '48.5%', flexGrow: 1, paddingVertical: space.md, paddingHorizontal: space.md, gap: 3, shadowOpacity: 0, elevation: 0 },
  catEmoji: { fontSize: 28, marginBottom: 2 },
  catMeta: { fontSize: 12.5, fontWeight: '700' },
  sceneList: { gap: space.sm },
  rank: { gap: space.sm },
  locked: { opacity: 0.6 },
  rankEmoji: { fontSize: 30 },
  xp: { fontSize: 16, fontWeight: '800', color: color.brand },
  bold: { fontWeight: '800' },
  input: { height: 50, borderRadius: radius.md, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, paddingHorizontal: space.lg, fontSize: 16, color: color.ink },
  empty: { textAlign: 'center', padding: space.xl },
  scene: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md },
  sceneIcon: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  sceneEmoji: { fontSize: 26 },
  sceneMeta: { alignItems: 'flex-end', gap: 4 },
  difficulty: { fontSize: 12, fontWeight: '800', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
});
