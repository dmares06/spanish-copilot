import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAccount } from '@/lib/account';
import { useCatalog } from '@/lib/catalog';
import { currentStreak, dailyIndex, isDue, rankFor } from '@/lib/progress';
import { usePractice } from '@/lib/selectors';
import { sceneKey, useStore } from '@/lib/store';
import { daysUntil, tripReadiness } from '@/lib/trip';
import type { Category, Scenario } from '@/lib/types';
import { Body, Button, Card, Chip, H1, H2, Label, Muted, Notice, ProgressBar, Screen, Stars } from '@/ui/kit';
import { color, radius, space, tint, tintInk } from '@/ui/theme';

const DIFFICULTY = ['', 'Easy', 'Medium', 'Hard'];

export default function Home() {
  const { catalog, error, reload } = useCatalog();
  const { state, ready } = useStore();
  const practice = usePractice();
  const { account } = useAccount();
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [custom, setCustom] = useState('');

  const categories = useMemo(() => new Map<string, Category>(catalog?.categories.map((c) => [c.id, c])), [catalog]);

  const scenarios = useMemo(() => {
    const words = query.trim().toLowerCase();
    return (catalog?.scenarios ?? []).filter(
      (s) =>
        (!categoryId || s.category === categoryId) &&
        (!words || `${s.title} ${s.character} ${s.intro}`.toLowerCase().includes(words)),
    );
  }, [catalog, query, categoryId]);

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
  const streak = currentStreak(state.streak);
  const daily = catalog.scenarios[dailyIndex(catalog.scenarios.length)];
  const due = state.phrases.filter((p) => p.language === state.language && isDue(p.card)).length;
  const starsOf = (s: Scenario) => state.scenes[sceneKey(state.language, s.id)]?.stars ?? 0;

  const readiness = tripReadiness(state.scenes, state.language);
  const tripDays = state.trip ? daysUntil(state.trip.date) : null;

  // Quick-chat picks the next Trip Pack scene when a trip is active, otherwise the next unmastered scene at the learner's level.
  const levelDifficulty = Math.max(1, catalog.levels.findIndex((l) => l.id === state.level) + 1);
  const nextTripScene = state.trip && readiness.nextId ? catalog.scenarios.find((s) => s.id === readiness.nextId) : null;
  const upNext = catalog.scenarios.find((s) => s.difficulty === levelDifficulty && starsOf(s) < 2 && s.id !== daily.id);
  const quickScene = nextTripScene ?? upNext ?? daily;

  const open = (id: string) => router.push({ pathname: '/scene/[id]', params: { id } });
  const openCustom = () => custom.trim() && router.push({ pathname: '/scene/[id]', params: { id: 'custom', custom: custom.trim() } });

  const header = (
    <View style={styles.header}>
      <View style={styles.topBar}>
        <Card style={styles.pill} onPress={() => router.push('/settings')} label="Settings: language, country and level">
          <Text style={styles.pillText}>
            {practice.country.flag} {practice.language.name} · {practice.level.name}
          </Text>
        </Card>
        <View style={styles.pill} accessibilityLabel={`${streak} day streak`}>
          <Text style={styles.pillText}>🔥 {streak}</Text>
        </View>
      </View>

      {account && !account.pro && (
        <Card style={styles.free} onPress={() => router.push('/upgrade')} label="Free plan. See plans">
          <View style={{ flex: 1 }}>
            <Body style={styles.bold}>{account.scenes_left ? 'Free plan · 1 conversation today' : "Today's free conversation is used"}</Body>
            <Muted>{account.scenes_left ? 'Go further with natural voices and all-day practice.' : 'Come back tomorrow, or keep going now.'}</Muted>
          </View>
          <Text style={styles.freeAction}>See plans</Text>
        </Card>
      )}

      {/* One-tap 2-minute quick chat */}
      <Card style={styles.hero}>
        <Label style={{ color: '#FFD9CF' }}>
          {nextTripScene ? 'NEXT ON YOUR TRIP PLAN' : '2-MINUTE LOCAL CHAT'}
        </Label>
        <View style={styles.row}>
          <Text style={styles.heroEmoji}>{quickScene.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>{quickScene.title}</Text>
            <Text style={styles.heroSub} numberOfLines={2}>
              {quickScene.intro}
            </Text>
          </View>
        </View>
        <Button title="Start 2-Min Local Chat" onPress={() => open(quickScene.id)} />
      </Card>

      {/* Trip Countdown */}
      {state.trip ? (
        <Card style={styles.tripCard} onPress={() => router.push('/trip')} label={`Trip to ${state.trip.destination}`}>
          <View style={styles.row}>
            <Text style={styles.tripEmoji}>✈️</Text>
            <View style={{ flex: 1 }}>
              <Body style={styles.bold}>
                {state.trip.destination}
                {tripDays !== null && tripDays > 0 ? ` in ${tripDays} ${tripDays === 1 ? 'day' : 'days'}` : tripDays === 0 ? ' · Today!' : ''}
              </Body>
              <Muted>
                Trip Ready: {readiness.done}/{readiness.total} scenes ({Math.round(readiness.pct * 100)}%)
              </Muted>
            </View>
            <Text style={styles.freeAction}>Plan →</Text>
          </View>
          <ProgressBar value={readiness.pct} />
        </Card>
      ) : (
        <Card style={styles.tripPrompt} onPress={() => router.push('/trip')} label="Set a trip countdown">
          <Text style={styles.tripEmoji}>✈️</Text>
          <View style={{ flex: 1 }}>
            <Body style={styles.bold}>Going somewhere soon?</Body>
            <Muted>Set a Trip Countdown for a 10-scene local crash course.</Muted>
          </View>
          <Text style={styles.freeAction}>Set →</Text>
        </Card>
      )}

      {/* Compact Quick Tools */}
      <View style={styles.tools}>
        <Card style={styles.toolCard} onPress={() => router.push('/survival')} label="Offline Pocket Survival Card">
          <Text style={styles.toolEmoji}>🆘</Text>
          <Body style={styles.toolTitle}>Survival</Body>
          <Muted style={styles.toolSub}>Offline card</Muted>
        </Card>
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
      </Card>

      <Card style={{ gap: space.sm }}>
        <H2>Got a real situation coming up?</H2>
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

      <H1 style={{ marginTop: space.sm }}>All scenes</H1>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={`Search ${catalog.scenarios.length} scenes`}
        placeholderTextColor={color.muted}
        style={styles.input}
        autoCorrect={false}
        clearButtonMode="while-editing"
        accessibilityLabel="Search scenes"
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.bleed}>
        <Chip title="All" selected={!categoryId} onPress={() => setCategoryId(null)} />
        {catalog.categories.map((c) => (
          <Chip key={c.id} title={`${c.emoji} ${c.name}`} selected={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <Screen>
      <FlatList
        data={scenarios}
        keyExtractor={(s) => s.id}
        ListHeaderComponent={header}
        ListEmptyComponent={<Muted style={styles.empty}>No scenes match. Try another word, or describe your own above.</Muted>}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={12}
        renderItem={({ item }) => {
          const hue = categories.get(item.category)?.hue ?? 20;
          return (
            <Card style={styles.scene} onPress={() => open(item.id)} label={`${item.title}, ${DIFFICULTY[item.difficulty]}`}>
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
                <Stars count={starsOf(item)} />
                <Text style={[styles.difficulty, { color: tintInk(hue) }]}>{DIFFICULTY[item.difficulty]}</Text>
              </View>
            </Card>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', padding: space.xl },
  list: { padding: space.lg, paddingBottom: space.xxl, gap: space.sm },
  header: { gap: space.md, marginBottom: space.xs },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pill: { paddingVertical: space.sm, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, shadowOpacity: 0, elevation: 0 },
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
  rank: { gap: space.sm },
  rankEmoji: { fontSize: 30 },
  xp: { fontSize: 16, fontWeight: '800', color: color.brand },
  bold: { fontWeight: '800' },
  input: { height: 50, borderRadius: radius.md, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, paddingHorizontal: space.lg, fontSize: 16, color: color.ink },
  chips: { gap: space.sm, paddingHorizontal: space.lg },
  bleed: { marginHorizontal: -space.lg },
  empty: { textAlign: 'center', padding: space.xl },
  scene: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md },
  sceneIcon: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  sceneEmoji: { fontSize: 26 },
  sceneMeta: { alignItems: 'flex-end', gap: 4 },
  difficulty: { fontSize: 12, fontWeight: '800' },
});
