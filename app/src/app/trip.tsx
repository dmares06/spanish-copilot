import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useCatalog } from '@/lib/catalog';
import { usePractice } from '@/lib/selectors';
import { sceneKey, useStore } from '@/lib/store';
import { dateInDays, daysUntil, TRIP_SCENE_IDS, tripReadiness } from '@/lib/trip';
import { Body, Button, Card, Chip, H1, H2, IconButton, Label, Muted, ProgressBar, Screen, Stars } from '@/ui/kit';
import { color, radius, space } from '@/ui/theme';

const PRESETS = [
  { label: '7 days', days: 7 },
  { label: '14 days', days: 14 },
  { label: '30 days', days: 30 },
  { label: '60 days', days: 60 },
];

/** Trip Countdown setup + the curated 10-scene "Trip Ready" crash course. */
export default function Trip() {
  const { catalog } = useCatalog();
  const { state, set } = useStore();
  const practice = usePractice();
  const [destination, setDestination] = useState(state.trip?.destination ?? practice?.country.name ?? '');
  const [date, setDate] = useState(state.trip?.date ?? dateInDays(14));

  const tripScenes = useMemo(() => {
    const byId = new Map((catalog?.scenarios ?? []).map((s) => [s.id, s]));
    return TRIP_SCENE_IDS.flatMap((id) => {
      const found = byId.get(id);
      return found ? [found] : [];
    });
  }, [catalog]);

  if (!practice) return null;

  const readiness = tripReadiness(state.scenes, state.language);
  const days = daysUntil(date);
  const activeTrip = state.trip;

  const save = () => {
    const cleanDest = destination.trim() || practice.country.name;
    const cleanDate = daysUntil(date) !== null ? date.trim() : dateInDays(14);
    set({ trip: { destination: cleanDest, date: cleanDate, language: practice.language.code, country: practice.country.id } });
  };

  const clear = () => {
    set({ trip: null });
    router.back();
  };

  const countdownLabel = (d: number | null) => {
    if (d === null) return 'Set a departure date';
    if (d > 1) return `${d} days until takeoff`;
    if (d === 1) return 'Tomorrow is takeoff!';
    if (d === 0) return 'Today is takeoff!';
    return 'Trip is underway';
  };

  return (
    <Screen>
      <View style={styles.bar}>
        <IconButton icon="←" label="Back" onPress={() => router.back()} />
        <H2>Trip Countdown</H2>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={styles.hero}>
          <Label style={{ color: '#FFD9CF' }}>✈️ TRIP READINESS · {Math.round(readiness.pct * 100)}%</Label>
          <H1 style={{ color: '#fff' }}>{activeTrip ? activeTrip.destination : practice.country.name}</H1>
          <Text style={styles.heroSub}>
            {countdownLabel(activeTrip ? daysUntil(activeTrip.date) : days)} · {readiness.done} of {readiness.total} essential scenes done
          </Text>
          <ProgressBar value={readiness.pct} />
          {readiness.nextId && (
            <Button
              title="Practice next trip scene"
              onPress={() => router.push({ pathname: '/scene/[id]', params: { id: readiness.nextId! } })}
              style={{ marginTop: space.xs }}
            />
          )}
        </Card>

        <Card style={styles.form}>
          <H2>{activeTrip ? 'Update your trip' : 'Set your trip'}</H2>
          <Label>Destination</Label>
          <TextInput
            value={destination}
            onChangeText={setDestination}
            placeholder={`e.g. ${practice.country.name}`}
            placeholderTextColor={color.muted}
            style={styles.input}
            maxLength={60}
          />
          <Label style={{ marginTop: space.xs }}>Departure</Label>
          <View style={styles.presets}>
            {PRESETS.map((p) => {
              const presetDate = dateInDays(p.days);
              return <Chip key={p.label} title={p.label} selected={date === presetDate} onPress={() => setDate(presetDate)} />;
            })}
          </View>
          <TextInput
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={color.muted}
            style={styles.input}
            autoCorrect={false}
            maxLength={10}
          />
          <View style={styles.formButtons}>
            <Button title={activeTrip ? 'Save changes' : 'Start Trip Countdown'} onPress={save} />
            {activeTrip && <Button title="Clear trip" kind="secondary" onPress={clear} />}
          </View>
        </Card>

        <H2 style={{ marginTop: space.sm }}>Your 10-scene Trip Pack</H2>
        <Muted>Complete these 10 quick conversations and you&apos;ll handle 90% of real travel moments in {practice.country.name}.</Muted>

        {tripScenes.map((s, i) => {
          const rec = state.scenes[sceneKey(state.language, s.id)];
          const done = !!rec && rec.plays > 0;
          return (
            <Card
              key={s.id}
              style={[styles.scene, done && styles.sceneDone]}
              onPress={() => router.push({ pathname: '/scene/[id]', params: { id: s.id } })}
              label={`${i + 1}. ${s.title}`}>
              <View style={[styles.badge, done && styles.badgeDone]}>
                <Text style={[styles.badgeText, done && { color: '#fff' }]}>{done ? '✓' : i + 1}</Text>
              </View>
              <Text style={styles.emoji}>{s.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Body style={styles.bold} numberOfLines={1}>
                  {s.title}
                </Body>
                <Muted numberOfLines={1}>{s.character}</Muted>
              </View>
              <Stars count={rec?.stars ?? 0} />
            </Card>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  content: { padding: space.lg, paddingBottom: space.xxl, gap: space.md },
  hero: { backgroundColor: color.ink, gap: space.sm },
  heroSub: { fontSize: 15, color: '#D9CFC4' },
  form: { gap: space.sm },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  input: { height: 48, borderRadius: radius.md, backgroundColor: color.bg, borderWidth: 1, borderColor: color.line, paddingHorizontal: space.md, fontSize: 16, color: color.ink },
  formButtons: { gap: space.sm, marginTop: space.xs },
  scene: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md },
  sceneDone: { backgroundColor: color.goodSoft, shadowOpacity: 0, elevation: 0 },
  badge: { width: 28, height: 28, borderRadius: 14, backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center' },
  badgeDone: { backgroundColor: color.good },
  badgeText: { fontSize: 13, fontWeight: '800', color: color.muted },
  emoji: { fontSize: 26 },
  bold: { fontWeight: '800' },
});
