import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { track } from '@/lib/analytics';
import { useCatalog } from '@/lib/catalog';
import { upsertPlace, type SavedPlace } from '@/lib/places';
import { usePractice } from '@/lib/selectors';
import { sceneKey, useStore } from '@/lib/store';
import { dateInDays, daysUntil, TRIP_SCENE_IDS, practiceStatus, tripPace, tripReadiness } from '@/lib/trip';
import { Body, Button, Card, Chip, H1, H2, IconButton, Label, Muted, ProgressBar, Screen, Stars } from '@/ui/kit';
import { color, radius, space } from '@/ui/theme';

const PRESETS = [
  { label: '7 days', days: 7 },
  { label: '14 days', days: 14 },
  { label: '30 days', days: 30 },
  { label: '60 days', days: 60 },
];

/** Review a personalized plan or an existing travel essentials pack. */
export default function Trip() {
  const { catalog } = useCatalog();
  const { state, set } = useStore();
  const practice = usePractice();
  const [destination, setDestination] = useState(state.trip?.destination ?? practice?.country.name ?? '');
  const [date, setDate] = useState(state.trip?.date ?? dateInDays(14));

  const tripScenes = useMemo(() => {
    const byId = new Map((catalog?.scenarios ?? []).map((s) => [s.id, s]));
    return (state.trip?.ids ?? TRIP_SCENE_IDS).flatMap((id) => {
      const found = byId.get(id);
      return found ? [found] : [];
    });
  }, [catalog, state.trip?.ids]);

  if (!practice) return null;

  const scope = state.trip?.planId ?? state.language;
  const readiness = tripReadiness(state.scenes, scope, tripScenes.map(s => s.id));
  const days = daysUntil(date);
  const activeTrip = state.trip;
  const departure = activeTrip ? daysUntil(activeTrip.date) : days;
  const next = tripScenes.find((s) => s.id === readiness.nextId);

  const save = () => {
    const cleanDest = destination.trim() || practice.country.name;
    if (days === null) return;
    const cleanDate = date.trim();
    const place: SavedPlace = {
      ...activeTrip,
      language: practice.language.code,
      country: practice.country.id,
      level: state.level,
      destination: cleanDest,
      date: cleanDate,
    };
    track('trip_set', { days_until: daysUntil(cleanDate) });
    set({
      trip: { ...activeTrip, destination: cleanDest, date: cleanDate, language: place.language, country: place.country },
      places: upsertPlace(state.places, place),
    });
  };

  const clear = () => {
    set({
      trip: null,
      places: upsertPlace(state.places, {
        language: practice.language.code,
        country: practice.country.id,
        level: state.level,
        destination: '',
        date: null,
      }),
    });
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
        <H2>My trip</H2>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={styles.hero}>
          <Label style={{ color: '#FFD9CF' }}>✈️ TRIP PRACTICE · {Math.round(readiness.pct * 100)}%</Label>
          <H1 style={{ color: '#fff' }}>{activeTrip ? activeTrip.destination : practice.country.name}</H1>
          <Text style={styles.heroSub}>
            {countdownLabel(departure)} · {readiness.done} of {readiness.total} conversations complete
          </Text>
          <Text style={styles.heroSub}>{tripPace(departure, readiness.total - readiness.done)}</Text>
          <ProgressBar value={readiness.pct} />
          {next && (
            <Button
              title={(readiness.retry ? 'Retry · ' : 'Practice · ') + next.title}
              onPress={() => router.push({ pathname: '/scene/[id]', params: { id: next.id } })}
              style={{ marginTop: space.xs }}
            />
          )}
        </Card>

        <Button title="Edit activities or import itinerary" kind="secondary" onPress={() => router.push('/onboarding')} />
        <Card style={styles.form} onPress={() => router.push('/survival')} label="Open pocket phrases">
          <H2>Pocket phrases · {practice.country.name}</H2>
          <Muted>Open once while online to save essential phrases. Show them in large text when you need help.</Muted>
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
          {days === null && <Muted>Enter a valid date in YYYY-MM-DD format.</Muted>}
          <View style={styles.formButtons}>
            <Button title={activeTrip ? 'Save changes' : 'Start Trip Countdown'} disabled={days === null} onPress={save} />
            {activeTrip && <Button title="Clear trip" kind="secondary" onPress={clear} />}
          </View>
        </Card>

        <H2 style={{ marginTop: space.sm }}>Your conversations</H2>
        <Muted>{activeTrip?.planId ? 'To reach Ready, meet every goal over at least two turns without revealing translations or hints.' : 'Meet every goal to complete a scene.'}</Muted>

        {tripScenes.map((s, i) => {
          const rec = state.scenes[sceneKey(scope, s.id)];
          const done = rec?.independent ?? ((rec?.stars ?? 0) >= 2);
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
                <Muted numberOfLines={1}>{activeTrip?.planId ? practiceStatus(rec) : s.character}</Muted>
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
