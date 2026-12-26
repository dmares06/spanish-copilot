import { requireOptionalNativeModule } from 'expo';
import { router } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { track } from '@/lib/analytics';
import { openPrivacy, openTerms } from '@/lib/app';
import { useCatalog } from '@/lib/catalog';
import { featured, suggestPlan, toggleScene } from '@/lib/itinerary';
import { activeTrip, upsertPlace } from '@/lib/places';
import { useStore } from '@/lib/store';
import { dateInDays, daysUntil, TRIP_SCENE_IDS } from '@/lib/trip';
import type { Country, Language } from '@/lib/types';
import { Body, Button, Card, Chip, H1, H2, Label, Links, Muted, Notice, Screen } from '@/ui/kit';
import { color, radius, space } from '@/ui/theme';

const reader = requireOptionalNativeModule<{ pick(): Promise<string | null> }>('LocalItinerary');
type Destination = { language: Language; country: Country };

export default function Onboarding() {
  const { catalog, error, reload } = useCatalog();
  const { state, set } = useStore();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [step, setStep] = useState(0);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState('');
  const [query, setQuery] = useState('');
  const [suggested, setSuggested] = useState<Destination[]>([]);
  const [detectedIds, setDetectedIds] = useState<string[]>([]);
  const [place, setPlace] = useState<Destination>();
  const [level, setLevel] = useState(state.level);
  const [date, setDate] = useState(state.trip?.date ?? dateInDays(14));
  const [ids, setIds] = useState<string[]>([...(state.trip?.ids ?? [])]);
  if (!catalog) return <Screen style={styles.page}>{error ? <Notice text={error} onRetry={reload} /> : <ActivityIndicator />}</Screen>;

  const destinations = catalog.languages.flatMap(language => language.countries.map(country => ({ country, language })));
  const matches = (s: string) => s.toLowerCase().includes(query.trim().toLowerCase());
  const scenes = catalog.scenarios;
  const go = (n: number) => {
    setQuery('');
    setNote('');
    setStep(n);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const analyze = (text: string) => {
    const result = suggestPlan(text, catalog.languages, scenes);
    setSuggested(result.destinations);
    setDetectedIds(result.ids);
    setPlace(undefined);
    setInput('');
    go(1);
    if (text.trim()) setNote(result.ids.length ? 'Suggested ' + result.ids.length + ' conversations. Review them after choosing your destination.' : 'No activities recognized. You can choose them in a moment.');
  };
  const pick = async () => {
    if (!reader) return;
    setLoading(true);
    setNote('');
    try {
      const text = await reader.pick();
      if (text) analyze(text);
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  const choose = (next: Destination) => {
    const saved = state.places.find(p => p.language === next.language.code && p.country === next.country.id);
    if (place?.country.id !== next.country.id || place?.language.code !== next.language.code) {
      setIds([...new Set([...detectedIds, ...(saved?.ids ?? [])])]);
    }
    setPlace(next);
    setDate(saved?.date ?? dateInDays(14));
    setLevel(saved?.level ?? state.level);
    go(2);
  };
  const save = (practiceOnly = false) => {
    if (!place) return;
    const language = place.language.code;
    const country = place.country.id;
    const existing = state.places.find(p => p.language === language && p.country === country);
    const saved = { language, country, level, destination: existing?.destination || place.country.name,
      date: practiceOnly ? null : date, ids: practiceOnly ? undefined : ids,
      planId: practiceOnly ? undefined : existing?.planId ?? 'trip-' + Date.now() };
    set({ language, country, level, onboarded: true, places: upsertPlace(state.places, saved),
      trip: activeTrip(saved, place.country.name) });
    if (!state.onboarded) track('onboarding_completed', { language, country, level, has_trip: !practiceOnly });
    if (state.onboarded) router.dismissTo('/');
    else router.replace('/');
  };
  const [current] = destinations.filter(p => p.language.code === state.language && p.country.id === state.country);
  const destinationList = query.trim() ? destinations.filter(p => matches(p.country.name + ' ' + p.language.name)) :
    [...suggested, ...destinations.filter(p => !suggested.some(s => s.country.id === p.country.id && s.language.code === p.language.code))];
  const options = query.trim() ? scenes.filter(s => matches(s.title + ' ' + s.intro)).map(s => s.id) : [...new Set([...ids, ...featured])];
  const valid = daysUntil(date) !== null;
  const noDate = date === '';
  return (
    <Screen>
      <ScrollView ref={scroll} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        {(step > 0 || state.onboarded) && <Button title="‹ Back" kind="ghost" style={styles.back}
          onPress={() => step ? go(step === 4 && noDate ? 2 : step - 1) : router.back()} />}
        <Label>LOCALSPEAK · {['Your plans', 'Destination', 'Trip details', 'Your conversations', 'Privacy'][step]}</Label>
        {!!note && <Muted>{note}</Muted>}
        {step === 0 && <>
          <H1>What’s on your itinerary?</H1>
          <Body>Practice the conversations you’ll have on your trip.</Body>
          {reader ? <Card style={styles.card}>
            <Button title="Import itinerary" onPress={pick} loading={loading} />
            <Muted>PDF with selectable text or TXT · up to 10 MB and 50 pages. The file stays on your device.</Muted>
          </Card> : Platform.OS === 'ios' && <Muted>Rebuild the iPhone app to enable PDF and TXT imports.</Muted>}
          <H2>Describe your plans</H2>
          <TextInput style={[styles.input, styles.description]} multiline value={input} onChangeText={setInput}
            placeholder="We’ll take the train from Tokyo to Kyoto, stay at a ryokan and try ramen."
            placeholderTextColor={color.muted} accessibilityLabel="Your travel plans" maxLength={12000} />
          <Muted>Paste or use keyboard dictation in English. LocalSpeak looks for familiar activities on this device and saves only your choices.</Muted>
          <Button title={input.trim() ? 'Find conversations' : 'Choose activities myself'} kind={reader ? 'secondary' : 'primary'} onPress={() => analyze(input)} />
        </>}
        {step === 1 && <>
          <H1>Where are you going?</H1>
          <Muted>Choose one destination and the language you’ll use there.</Muted>
          <TextInput style={styles.input} placeholder="Search country or language" value={query} onChangeText={setQuery} />
          {!query && !!suggested.length && <Label>Suggested destinations first</Label>}
          {!query && !suggested.length && current && state.onboarded && <Button title={'Keep ' + current.country.name} onPress={() => choose(current)} />}
          {!destinationList.length && <Muted>Try the country name or language.</Muted>}
          {destinationList.map(p => <Card key={p.language.code + p.country.id} onPress={() => choose(p)} label={p.country.name + ', ' + p.language.name}>
            <Body>{p.country.flag}  {p.country.name} · {p.language.name}</Body>
          </Card>)}
        </>}
        {step === 2 && place && <>
          <H1>{place.country.flag} {place.country.name}</H1>
          <H2>When do you leave?</H2>
          <View style={styles.wrap}>{[7,14,30,60].map(d => <Chip key={d} title={d + ' days'} selected={date === dateInDays(d)} onPress={() => setDate(dateInDays(d))} />)}</View>
          <TextInput style={styles.input} placeholder="YYYY-MM-DD" accessibilityLabel="Departure date" value={date} onChangeText={setDate} maxLength={10} />
          {!valid && <Muted>Enter a valid departure date in YYYY-MM-DD format.</Muted>}
          <H2>How’s your {place.language.name}?</H2>
          <View style={styles.wrap}>{catalog.levels.map(l => <Chip key={l.id} title={l.name} selected={level === l.id} onPress={() => setLevel(l.id)} />)}</View>
          <Button title="Review activities" disabled={!valid} onPress={() => go(3)} />
          {!state.onboarded && <Button title="Just practice without a trip" kind="ghost" onPress={() => { setDate(''); go(4); }} />}
        </>}
        {step === 3 && place && <>
          <H1>Practice in {place.language.name}</H1>
          <Muted>{place.country.name} · {date} · {ids.length} selected</Muted>
          <Body>Tap to add or remove conversations. You’ll practice them in the order selected.</Body>
          <Button title={state.onboarded ? 'Save my plan' : 'Continue'} disabled={!ids.length} onPress={() => state.onboarded ? save() : go(4)} />
          <TextInput style={styles.input} placeholder="Find an activity, like skiing" value={query} onChangeText={setQuery} />
          <View style={styles.wrap}>{options.map(id => {
            const scene = scenes.find(s => s.id === id);
            if (!scene) return null;
            const order = ids.indexOf(id);
            return <Chip key={id} title={(order < 0 ? scene.emoji : '✓ ' + (order + 1)) + ' ' + scene.title} selected={order >= 0} onPress={() => setIds(toggleScene(ids, id))} />;
          })}</View>
          {!options.length && <Muted>Try another keyword. You can also practice a custom situation in the library.</Muted>}
          {!ids.length && <Button title="Use 10 travel essentials" kind="secondary" onPress={() => setIds([...TRIP_SCENE_IDS])} />}
        </>}
        {step === 4 && <>
          <H1>Before you start</H1>
          <Body>To run your conversations, LocalSpeak shares some of your data with two outside AI companies:</Body>
          <Card style={styles.card}>
            <H2>Groq</H2>
            <Body>Gets recordings of your voice while you practice, and the text of your conversation, including situations you describe. It turns speech into text and writes the replies, hints and coaching.</Body>
          </Card>
          <Card style={styles.card}>
            <H2>ElevenLabs</H2>
            <Body>Gets the text to read aloud, such as the other person's lines. It turns that text into a voice.</Body>
          </Card>
          <Body>Your itinerary file and pasted plans are not sent. By tapping “Agree and start” you allow this sharing.</Body>
          <Muted>AI can make mistakes. Leave sensitive details out of practice conversations.</Muted>
          <Links items={[{title:'Terms of Use', onPress: openTerms}, {title:'Privacy Policy', onPress: openPrivacy}]} />
          <Button title="Agree and start" onPress={() => save(noDate)} />
        </>}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { padding: space.xl, paddingBottom: space.xxl, gap: space.lg },
  card: { gap: space.md },
  back: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  input: { color: color.ink, backgroundColor: color.card, padding: space.lg, fontSize: 16, borderRadius: radius.md, borderWidth: 1, borderColor: color.line },
  description: { minHeight: 125, textAlignVertical: 'top' },
});
