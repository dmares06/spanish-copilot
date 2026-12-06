import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useCatalog } from '@/lib/catalog';
import { useStore } from '@/lib/store';
import type { Language } from '@/lib/types';
import { Body, Button, Card, H1, Muted, Notice, Screen } from '@/ui/kit';
import { color, space } from '@/ui/theme';

const LEVEL_BLURB: Record<string, string> = {
  beginner: 'I know a few words. Speak slowly and keep it simple.',
  intermediate: 'I can get by. Talk to me normally, just not too fast.',
  advanced: 'Talk to me like a local, slang and all.',
};

/** Pick a language, then where you're going, then your level. Also used to change them later. */
export default function Onboarding() {
  const { catalog, error, reload } = useCatalog();
  const { state, set } = useStore();
  const [language, setLanguage] = useState<Language | null>(null);
  const [country, setCountry] = useState<string | null>(null);

  if (!catalog) {
    return (
      <Screen style={styles.center}>
        {error ? <Notice text={error} onRetry={reload} /> : <ActivityIndicator color={color.brand} />}
      </Screen>
    );
  }

  const finish = (level: string) => {
    set({ language: language!.code, country: country!, level, onboarded: true });
    router.replace('/');
  };

  const pickLanguage = (l: Language) => {
    setLanguage(l);
    if (l.countries.length === 1) setCountry(l.countries[0].id);
  };

  const back = () => {
    if (country && language!.countries.length > 1) setCountry(null);
    else if (language) (setLanguage(null), setCountry(null));
    else router.back();
  };

  const step = !language ? 0 : !country ? 1 : 2;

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
                <Card key={l.id} onPress={() => finish(l.id)} label={l.name}>
                  <Body style={styles.bold}>{l.name}</Body>
                  <Muted>{LEVEL_BLURB[l.id] ?? ''}</Muted>
                </Card>
              ))}
            </View>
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
});
