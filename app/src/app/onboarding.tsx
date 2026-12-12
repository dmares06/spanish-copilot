import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { APP_NAME, openPrivacy, openTerms } from '@/lib/app';
import { useCatalog } from '@/lib/catalog';
import { useStore } from '@/lib/store';
import { dateInDays } from '@/lib/trip';
import type { Language } from '@/lib/types';
import { Body, Button, Card, H1, Links, Muted, Notice, Screen } from '@/ui/kit';
import { color, space } from '@/ui/theme';

const LEVEL_BLURB: Record<string, string> = {
  beginner: 'I know a few words. Speak slowly and keep it simple.',
  intermediate: 'I can get by. Talk to me normally, just not too fast.',
  advanced: 'Talk to me like a local, slang and all.',
};

/**
 * Pick a language, then where you're going, then your level. Also used to change them later.
 * The first time through, it ends by asking for agreement to how the app uses AI services.
 */
export default function Onboarding() {
  const { catalog, error, reload } = useCatalog();
  const { state, set } = useStore();
  const [language, setLanguage] = useState<Language | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [level, setLevel] = useState<string | null>(null);
  const [tripChoice, setTripChoice] = useState<number | 'none' | null>(null);

  if (!catalog) {
    return (
      <Screen style={styles.center}>
        {error ? <Notice text={error} onRetry={reload} /> : <ActivityIndicator color={color.brand} />}
      </Screen>
    );
  }

  const finish = (chosenLevel: string, chosenTrip: number | 'none' | null = tripChoice) => {
    const selectedCountry = language!.countries.find((c) => c.id === country) ?? language!.countries[0];
    const trip =
      typeof chosenTrip === 'number'
        ? { destination: selectedCountry.name, date: dateInDays(chosenTrip), language: language!.code, country: selectedCountry.id }
        : state.trip;
    set({ language: language!.code, country: country!, level: chosenLevel, onboarded: true, ...(typeof chosenTrip === 'number' ? { trip } : {}) });
    router.replace('/');
  };
  // People who already agreed are done once they pick a level.
  const pickLevel = (id: string) => (state.onboarded ? finish(id) : setLevel(id));

  const pickLanguage = (l: Language) => {
    setLanguage(l);
    if (l.countries.length === 1) setCountry(l.countries[0].id);
  };

  const back = () => {
    if (tripChoice !== null) setTripChoice(null);
    else if (level) setLevel(null);
    else if (country && language!.countries.length > 1) setCountry(null);
    else if (language) {
      setLanguage(null);
      setCountry(null);
    } else router.back();
  };

  const step = !language ? 0 : !country ? 1 : !level ? 2 : tripChoice === null ? 3 : 4;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {(step > 0 || state.onboarded) && <Button kind="ghost" title="‹ Back" onPress={back} style={styles.back} />}

        {step === 0 && (
          <>
            <H1>What do you want to speak?</H1>
            <Muted style={styles.sub}>Practice the conversations you'll actually have: ordering, asking, getting around.</Muted>
            <View style={styles.grid}>
              {catalog.languages.map((l) => (
                <Card key={l.code} style={styles.tile} onPress={() => pickLanguage(l)} label={l.name}>
                  <Text style={styles.flag}>{l.countries[0].flag}</Text>
                  <Body style={styles.bold}>{l.name}</Body>
                  <Muted>{l.native}</Muted>
                </Card>
              ))}
            </View>
          </>
        )}

        {step === 1 && (
          <>
            <H1>Where are you headed?</H1>
            <Muted style={styles.sub}>People will talk the way they do there: local words, prices and manners.</Muted>
            <View style={styles.grid}>
              {language!.countries.map((c) => (
                <Card key={c.id} style={styles.tile} onPress={() => setCountry(c.id)} label={c.name}>
                  <Text style={styles.flag}>{c.flag}</Text>
                  <Body style={styles.bold}>{c.name}</Body>
                </Card>
              ))}
            </View>
          </>
        )}

        {step === 2 && (
          <>
            <H1>How's your {language!.name}?</H1>
            <Muted style={styles.sub}>You can change this any time.</Muted>
            <View style={{ gap: space.md }}>
              {catalog.levels.map((l) => (
                <Card key={l.id} onPress={() => pickLevel(l.id)} label={l.name}>
                  <Body style={styles.bold}>{l.name}</Body>
                  <Muted>{LEVEL_BLURB[l.id] ?? ''}</Muted>
                </Card>
              ))}
            </View>
          </>
        )}

        {step === 3 && (
          <>
            <H1>When&apos;s your trip?</H1>
            <Muted style={styles.sub}>We&apos;ll build a quick 10-scene crash course so you&apos;re ready before takeoff.</Muted>
            <View style={{ gap: space.md }}>
              {[
                { label: '✈️ In 7 days', sub: 'Fastest crash course', value: 7 as const },
                { label: '🗓️ In 14 days', sub: 'Two-week prep plan', value: 14 as const },
                { label: '🌍 In 30 days', sub: 'Full 30-day trip prep', value: 30 as const },
                { label: '💬 Just practicing', sub: 'No trip date yet', value: 'none' as const },
              ].map((opt) => (
                <Card key={opt.label} onPress={() => setTripChoice(opt.value)} label={opt.label}>
                  <Body style={styles.bold}>{opt.label}</Body>
                  <Muted>{opt.sub}</Muted>
                </Card>
              ))}
            </View>
          </>
        )}

        {step === 4 && (
          <>
            <H1>Before you start</H1>
            <Muted style={styles.sub}>{APP_NAME} uses AI to play the people you talk to.</Muted>
            <Card style={styles.consent}>
              <Body>
                <Body style={styles.bold}>What you say and type is sent to AI services</Body> to understand your speech, write the replies and read them aloud.
              </Body>
              <Body>Nothing is linked to your name. There is no account, and conversations are not stored.</Body>
              <Body>AI can make mistakes. Please don't share sensitive personal information in a conversation.</Body>
            </Card>
            <Button title="Agree and start" onPress={() => finish(level!)} style={styles.agree} />
            <Muted style={styles.legal}>By continuing you agree to the Terms of Use and Privacy Policy.</Muted>
            <Links
              items={[
                { title: 'Terms of Use', onPress: openTerms },
                { title: 'Privacy Policy', onPress: openPrivacy },
              ]}
            />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', padding: space.xl },
  content: { padding: space.xl, paddingBottom: space.xxl },
  back: { alignSelf: 'flex-start', paddingHorizontal: 0, minHeight: 40 },
  sub: { marginTop: space.sm, marginBottom: space.xl, fontSize: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { width: '47.5%', flexGrow: 1, gap: 2 },
  flag: { fontSize: 34, marginBottom: space.xs },
  bold: { fontWeight: '800' },
  consent: { gap: space.md },
  agree: { marginTop: space.xl },
  legal: { textAlign: 'center', marginVertical: space.md },
});
