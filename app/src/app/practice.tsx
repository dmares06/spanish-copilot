import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useCatalog } from '@/lib/catalog';
import { activeTrip, removePlace, upsertPlace, type SavedPlace } from '@/lib/places';
import { daysUntil } from '@/lib/trip';
import { useStore } from '@/lib/store';
import type { Country, Language } from '@/lib/types';
import { Body, Button, Card, Chip, H1, H2, IconButton, Label, Muted, Screen } from '@/ui/kit';
import { color, space } from '@/ui/theme';

const LEVEL_BLURB: Record<string, string> = {
  beginner: 'I know a few words. Speak slowly and keep it simple.',
  intermediate: 'I can get by. Talk to me normally, just not too fast.',
  advanced: 'Talk to me like a local, slang and all.',
};

/** Switch language, place, and how the app talks, without replaying the first-time walkthrough. */
export default function Practice() {
  const { catalog } = useCatalog();
  const { state, set } = useStore();
  const [languageCode, setLanguageCode] = useState(state.language);

  if (!catalog) return null;

  const language = catalog.languages.find((l) => l.code === languageCode) ?? catalog.languages[0];
  const countryName = (code: string, countryId: string) =>
    catalog.languages.find((l) => l.code === code)?.countries.find((c) => c.id === countryId)?.name ?? countryId;

  const commit = (nextLanguage: string, country: string, level: string) => {
    const existing = state.places.find((p) => p.language === nextLanguage && p.country === country);
    const place: SavedPlace = {
      ...existing,
      language: nextLanguage,
      country,
      level,
      destination: existing?.destination ?? '',
      date: existing?.date ?? null,
    };
    set({
      language: nextLanguage,
      country,
      level,
      places: upsertPlace(state.places, place),
      trip: activeTrip(place, countryName(nextLanguage, country)),
    });
    setLanguageCode(nextLanguage);
  };

  const pickLanguage = (l: Language) => {
    setLanguageCode(l.code);
    if (l.countries.length === 1) commit(l.code, l.countries[0].id, state.level);
  };

  const pickCountry = (c: Country) => commit(language.code, c.id, state.level);

  const pickLevel = (level: string) => {
    if (!state.country) return;
    commit(state.language, state.country, level);
  };

  const openPlace = (place: SavedPlace) => commit(place.language, place.country, place.level);

  const dropPlace = (place: SavedPlace) => set({ places: removePlace(state.places, place) });

  return (
    <Screen>
      <View style={styles.bar}>
        <IconButton icon="‹" label="Back" onPress={() => router.back()} />
        <H1>Practicing</H1>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Muted>Choose a language and a place. Stars and saved phrases stay with each language when you switch.</Muted>

        <View style={styles.block}>
          <Label>Language</Label>
          <View style={styles.chips}>
            {catalog.languages.map((l) => (
              <Chip key={l.code} title={l.name} selected={l.code === language.code} onPress={() => pickLanguage(l)} />
            ))}
          </View>
        </View>

        <View style={styles.block}>
          <Label>Place</Label>
          <Muted>
            {language.code === state.language
              ? 'People talk the way they do there: local words, prices, and manners.'
              : `Pick a place to switch to ${language.name}.`}
          </Muted>
          <View style={styles.grid}>
            {language.countries.map((c) => {
              const selected = state.language === language.code && state.country === c.id;
              return (
                <Card key={c.id} style={[styles.tile, selected && styles.tileOn]} onPress={() => pickCountry(c)} label={c.name}>
                  <Text style={styles.flag}>{c.flag}</Text>
                  <Body style={styles.bold}>{c.name}</Body>
                  {selected && <Text style={styles.active}>Active</Text>}
                </Card>
              );
            })}
          </View>
        </View>

        <View style={styles.block}>
          <Label>How we talk to you</Label>
          <Muted>This is your pace. Easy, Medium, and Hard on a scene are the situation, separate from this.</Muted>
          <View style={styles.levels}>
            {catalog.levels.map((l) => (
              <Card key={l.id} style={state.level === l.id && styles.tileOn} onPress={() => pickLevel(l.id)} label={l.name}>
                <Body style={styles.bold}>{l.name}</Body>
                <Muted>{LEVEL_BLURB[l.id] ?? ''}</Muted>
              </Card>
            ))}
          </View>
        </View>

        {state.places.length > 0 && (
          <View style={styles.block}>
            <H2>Saved places</H2>
            <Muted>One place is active. Tap another to switch the language, the place, and its trip countdown.</Muted>
            {state.places.map((place) => {
              const active = place.language === state.language && place.country === state.country;
              const name = place.destination.trim() || countryName(place.language, place.country);
              const lang = catalog.languages.find((l) => l.code === place.language);
              const flag = lang?.countries.find((c) => c.id === place.country)?.flag ?? '';
              const when = place.date ? daysUntil(place.date) : null;
              const whenLabel = when === null ? 'Just practicing' : when > 0 ? `In ${when} days` : when === 0 ? 'Today' : 'Trip underway';
              return (
                <View key={`${place.language}:${place.country}`} style={styles.placeRow}>
                  <Card style={[styles.place, { flex: 1 }]} onPress={() => openPlace(place)} label={`${name}, ${whenLabel}`}>
                    <Text style={styles.placeFlag}>{flag}</Text>
                    <View style={{ flex: 1 }}>
                      <Body style={styles.bold}>{name}</Body>
                      <Muted>
                        {lang?.name ?? place.language} · {catalog.levels.find((l) => l.id === place.level)?.name ?? place.level} · {whenLabel}
                      </Muted>
                    </View>
                    {active && <Text style={styles.active}>Active</Text>}
                  </Card>
                  {!active && <Button title="Remove" kind="ghost" onPress={() => dropPlace(place)} style={styles.remove} />}
                </View>
              );
            })}
          </View>
        )}

        <Button title="Voice, reminders, and plan" kind="secondary" onPress={() => router.push('/settings')} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  content: { padding: space.lg, paddingBottom: space.xxl, gap: space.xl },
  block: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { width: '47.5%', flexGrow: 1, gap: 2 },
  tileOn: { borderWidth: 2, borderColor: color.brand },
  flag: { fontSize: 32 },
  levels: { gap: space.sm },
  bold: { fontWeight: '800' },
  active: { fontSize: 13, fontWeight: '800', color: color.brand },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  place: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  placeFlag: { fontSize: 28 },
  remove: { minHeight: 44, paddingHorizontal: space.sm },
});
