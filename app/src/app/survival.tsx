import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { api } from '@/lib/api';
import { usePractice } from '@/lib/selectors';
import { useStore } from '@/lib/store';
import type { SurvivalPhrase } from '@/lib/types';
import { useSpeaker } from '@/lib/speaker';
import { stopSpeaking } from '@/lib/voice';
import { Body, Button, Card, Chip, H2, IconButton, Label, Muted, Notice, Screen, tap } from '@/ui/kit';
import { color, radius, space } from '@/ui/theme';

const cacheKey = (language: string, country: string) => `localspeak.survival.v1:${language}:${country}`;

/** Offline pocket survival card: 20 essential local phrases with device audio and giant "Show to a local" mode. */
export default function Survival() {
  const practice = usePractice();
  if (!practice) return null;
  return <PocketCard key={cacheKey(practice.language.code, practice.country.id)} practice={practice} />;
}

function PocketCard({ practice }: { practice: NonNullable<ReturnType<typeof usePractice>> }) {
  const { state, savePhrase, removePhrase } = useStore();
  const speak = useSpeaker();
  const [items, setItems] = useState<SurvivalPhrase[] | null>(null);
  const [offlineReady, setOfflineReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [showing, setShowing] = useState<SurvivalPhrase | null>(null);

  const [retry, setRetry] = useState(0);
  const load = () => {
    setError(null);
    setItems(null);
    setOfflineReady(false);
    setCategory(null);
    setShowing(null);
    setRetry((n) => n + 1);
  };

  const languageCode = practice.language.code;
  const countryId = practice.country.id;
  useEffect(() => {
    let active = true;
    const key = cacheKey(languageCode, countryId);
    async function prepare(language: string, country: string) {
      const cached = await AsyncStorage.getItem(key).catch(() => null);
      if (!active) return;
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length && parsed.every((p) => p?.text && p.translation && p.category)) {
            setItems(parsed);
            setOfflineReady(true);
            return;
          }
        } catch {
          // Replace an unreadable cache with a fresh copy.
        }
      }
      try {
        const fresh = await api.survival(language, country);
        if (!active) return;
        setItems(fresh);
        await AsyncStorage.setItem(key, JSON.stringify(fresh));
        if (active) setOfflineReady(true);
      } catch (e) {
        if (active) setError((e as Error).message);
      }
    }
    void prepare(languageCode, countryId);
    return () => {
      active = false;
      stopSpeaking();
    };
  }, [languageCode, countryId, retry]);

  const categories = useMemo(() => [...new Set((items ?? []).map((p) => p.category))], [items]);
  const visible = useMemo(() => (items ?? []).filter((p) => !category || p.category === category), [items, category]);

  const isSaved = (text: string) => state.phrases.some((p) => p.language === state.language && p.text === text);

  // The natural voice when online; offline, the phone's voice takes over by itself.
  const speakPhrase = (text: string) => speak(text);

  return (
    <Screen>
      <View style={styles.bar}>
        <IconButton icon="←" label="Back" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <H2 numberOfLines={1}>Pocket Survival Card</H2>
          <Muted numberOfLines={1}>
            {practice.country.flag} {practice.country.name} · {offlineReady ? 'Saved offline ✓' : error ? 'Not saved' : 'Loading…'}
          </Muted>
        </View>
      </View>

      {!items && !error ? (
        <View style={styles.center}>
          <ActivityIndicator color={color.brand} size="large" />
          <Muted style={{ marginTop: space.md }}>Translating 20 survival phrases for {practice.country.name}…</Muted>
        </View>
      ) : error && !items ? (
        <View style={styles.center}>
          <Notice text={error} onRetry={load} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {error && <Notice text="Couldn’t save offline. You can still use these phrases for now." onRetry={load} />}
          <Card style={styles.banner}>
            <Body style={styles.bold}>{offlineReady ? 'Available in airplane mode' : 'Pocket phrases'}</Body>
            <Muted>Tap 🔊 to play with your phone&apos;s voice, or Show to hold up giant text to a local.</Muted>
          </Card>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.bleed}>
            <Chip title="All" selected={!category} onPress={() => setCategory(null)} />
            {categories.map((c) => (
              <Chip key={c} title={c} selected={category === c} onPress={() => setCategory(c)} />
            ))}
          </ScrollView>

          {visible.map((p) => {
            const saved = isSaved(p.text);
            return (
              <Card key={p.text} style={styles.row}>
                <Label>{p.category}</Label>
                <Text style={styles.phrase}>{p.text}</Text>
                {p.romanization ? <Text style={styles.roman}>{p.romanization}</Text> : null}
                <Muted>{p.translation}</Muted>
                <View style={styles.actions}>
                  <Pressable
                    onPress={() => (tap(), speakPhrase(p.text))}
                    style={styles.pillBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Play ${p.text}`}>
                    <Text style={styles.pillText}>🔊 Speak</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => (tap(), setShowing(p))}
                    style={[styles.pillBtn, styles.showBtn]}
                    accessibilityRole="button"
                    accessibilityLabel={`Show ${p.text} full screen`}>
                    <Text style={[styles.pillText, { color: '#fff' }]}>👁 Show local</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => (tap(), saved ? removePhrase(p.text) : savePhrase(p))}
                    style={styles.starBtn}
                    accessibilityRole="button"
                    accessibilityLabel={saved ? 'Remove from phrasebook' : 'Save to phrasebook'}>
                    <Text style={[styles.star, saved && { color: color.gold }]}>{saved ? '★' : '☆'}</Text>
                  </Pressable>
                </View>
              </Card>
            );
          })}
        </ScrollView>
      )}

      <Modal visible={!!showing} animationType="fade" onRequestClose={() => setShowing(null)}>
        {showing && (
          <View style={styles.bigModal}>
            <Label style={{ color: '#FFD9CF' }}>
              {practice.country.flag} {practice.country.name.toUpperCase()}
            </Label>
            <View style={styles.bigBody}>
              <Text style={styles.bigText} adjustsFontSizeToFit numberOfLines={5}>
                {showing.text}
              </Text>
              {showing.romanization ? <Text style={styles.bigRoman}>{showing.romanization}</Text> : null}
              <Text style={styles.bigEnglish}>{showing.translation}</Text>
            </View>
            <View style={styles.bigFooter}>
              <Button title="🔊 Speak aloud" onPress={() => speakPhrase(showing.text)} />
              <Button title="Done" kind="secondary" onPress={() => setShowing(null)} />
            </View>
          </View>
        )}
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  list: { padding: space.lg, paddingBottom: space.xxl, gap: space.md },
  banner: { backgroundColor: color.goodSoft, shadowOpacity: 0, elevation: 0, gap: space.xs },
  bold: { fontWeight: '800' },
  chips: { gap: space.sm, paddingHorizontal: space.lg },
  bleed: { marginHorizontal: -space.lg },
  row: { gap: space.xs },
  phrase: { fontSize: 20, fontWeight: '800', color: color.ink, lineHeight: 27 },
  roman: { fontSize: 14, fontStyle: 'italic', color: color.muted },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  pillBtn: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: color.bg, borderWidth: 1, borderColor: color.line },
  showBtn: { backgroundColor: color.ink, borderColor: color.ink },
  pillText: { fontSize: 13.5, fontWeight: '800', color: color.ink },
  starBtn: { marginLeft: 'auto', width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: color.bg },
  star: { fontSize: 20, color: color.muted },
  bigModal: { flex: 1, backgroundColor: color.ink, padding: space.xl, paddingTop: 64, paddingBottom: 40, justifyContent: 'space-between' },
  bigBody: { flex: 1, justifyContent: 'center', gap: space.lg },
  bigText: { fontSize: 42, fontWeight: '900', color: '#FFFFFF', lineHeight: 52 },
  bigRoman: { fontSize: 22, fontStyle: 'italic', color: '#FFD9CF' },
  bigEnglish: { fontSize: 19, color: '#D9CFC4' },
  bigFooter: { gap: space.sm },
});
