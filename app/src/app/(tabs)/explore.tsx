import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useCatalog } from '@/lib/catalog';
import { scenesToUnlock } from '@/lib/progress';
import { usePractice } from '@/lib/selectors';
import { sceneKey, useStore } from '@/lib/store';
import type { Category, Scenario } from '@/lib/types';
import { Body, Button, Card, Chip, H1, H2, Muted, Notice, Screen, Stars, tap } from '@/ui/kit';
import { color, radius, space, tint, tintInk } from '@/ui/theme';

const DIFFICULTY = ['', 'Easy', 'Medium', 'Hard'];

/** Explore: every situation, by category or by search, plus the learner's own. */
export default function Explore() {
  const { catalog, error, reload } = useCatalog();
  const { state } = useStore();
  const practice = usePractice();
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

  if (!catalog || !practice) {
    return (
      <Screen tab style={styles.center}>
        {error ? <Notice text={error} onRetry={reload} /> : <ActivityIndicator color={color.brand} />}
      </Screen>
    );
  }

  const starsOf = (s: Scenario) => state.scenes[sceneKey(state.language, s.id)]?.stars ?? 0;
  const starsById = (id: string) => state.scenes[sceneKey(state.language, id)]?.stars ?? 0;
  const toUnlock = (s: Scenario) => scenesToUnlock(s, catalog.scenarios, starsById, levelDifficulty, state.xp);
  const activeCategory = categoryId ? categories.get(categoryId) : null;

  const open = (id: string) => router.push({ pathname: '/scene/[id]', params: { id } });
  const openCustom = () => custom.trim() && router.push({ pathname: '/scene/[id]', params: { id: 'custom', custom: custom.trim() } });

  return (
    <Screen tab>
      <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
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

      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', padding: space.xl },
  list: { padding: space.lg, paddingBottom: space.xxl, gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  freeAction: { fontSize: 14, fontWeight: '800', color: color.brand },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xs },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  catCard: { width: '48.5%', flexGrow: 1, paddingVertical: space.md, paddingHorizontal: space.md, gap: 3, shadowOpacity: 0, elevation: 0 },
  catEmoji: { fontSize: 28, marginBottom: 2 },
  catMeta: { fontSize: 12.5, fontWeight: '700' },
  sceneList: { gap: space.sm },
  locked: { opacity: 0.6 },
  bold: { fontWeight: '800' },
  input: { height: 50, borderRadius: radius.md, backgroundColor: color.card, borderWidth: 1, borderColor: color.line, paddingHorizontal: space.lg, fontSize: 16, color: color.ink },
  empty: { textAlign: 'center', padding: space.xl },
  scene: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md },
  sceneIcon: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  sceneEmoji: { fontSize: 26 },
  sceneMeta: { alignItems: 'flex-end', gap: 4 },
  difficulty: { fontSize: 12, fontWeight: '800', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
});
