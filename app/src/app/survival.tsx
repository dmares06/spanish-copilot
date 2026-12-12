import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAccount } from '@/lib/account';
import { api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { usePractice } from '@/lib/selectors';
import { useStore } from '@/lib/store';
import type { SurvivalPhrase } from '@/lib/types';
import { chooseVoice, say, sayNaturally, stopSpeaking } from '@/lib/voice';
import { Body, Button, Card, Chip, H2, IconButton, Label, Muted, Notice, Screen, tap } from '@/ui/kit';
import { color, radius, space } from '@/ui/theme';

const cacheKey = (language: string, country: string) => `localspeak.survival.v1:${language}:${country}`;

/** Offline pocket survival card: 20 essential local phrases with device audio and giant "Show to a local" mode. */
export default function Survival() {
  const practice = usePractice();
  const { catalog } = useCatalog();
  const { account, setVoiceLeft } = useAccount();
  const { state, savePhrase, removePhrase } = useStore();
  const [items, setItems] = useState<SurvivalPhrase[] | null>(null);
  const [offlineReady, setOfflineReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [showing, setShowing] = useState<SurvivalPhrase | null>(null);

  const load = useCallback(async () => {
    if (!practice) return;
    setError(null);
    setItems(null);
    setOfflineReady(false);
    const key = cacheKey(practice.language.code, practice.country.id);
    const cached = await AsyncStorage.getItem(key).catch(() => null);
    if (cached) {
      try {
        const parsed = JSON.parse(cached) as SurvivalPhrase[];
        if (Array.isArray(parsed) && parsed.length) {
          setItems(parsed);
          setOfflineReady(true);
          return;
        }
      } catch {
        // ignore corrupt cache
      }
    }
    try {
      const fresh = await api.survival(practice.language.code, practice.country.id);
      setItems(fresh);
      setOfflineReady(true);
      await AsyncStorage.setItem(key, JSON.stringify(fresh)).catch(() => {});
    } catch (e) {
      setError((e as Error).message);
    }
  }, [practice]);

  useEffect(() => {
    let active = true;
    if (!practice) return;
    const key = cacheKey(practice.language.code, practice.country.id);
    AsyncStorage.getItem(key)
      .catch(() => null)
      .then(async (cached) => {
        if (!active) return;
        if (cached) {
          try {
            const parsed = JSON.parse(cached) as SurvivalPhrase[];
            if (Array.isArray(parsed) && parsed.length) {
              setItems(parsed);
              setOfflineReady(true);
              return;
            }
          } catch {
            // ignore corrupt cache
          }
        }
        try {
          const fresh = await api.survival(practice.language.code, practice.country.id);
          if (!active) return;
          setItems(fresh);
          setOfflineReady(true);
          await AsyncStorage.setItem(key, JSON.stringify(fresh)).catch(() => {});
        } catch (e) {
          if (active) setError((e as Error).message);
        }
      });
    return () => {
      active = false;
      stopSpeaking();
    };
  }, [practice]);

  const categories = useMemo(() => [...new Set((items ?? []).map((p) => p.category))], [items]);
  const visible = useMemo(() => (items ?? []).filter((p) => !category || p.category === category), [items, category]);

  if (!practice) return null;

  const isSaved = (text: string) => state.phrases.some((p) => p.language === state.language && p.text === text);

  const speakPhrase = (text: string) => {
    const voice = practice.language.natural_voice ? chooseVoice(state.voice, undefined, catalog?.voices ?? []) : null;
    if (!voice || account?.voice_left === 0) return say(text, practice.country.locale, practice.level.speech_rate);
    sayNaturally(text, voice, practice.language.code, practice.country.locale, practice.level.speech_rate).then(
      (left) => left !== null && setVoiceLeft(left),
    );
  };

  return (
    <Screen>
      <View style={styles.bar}>
        <IconButton icon="←" label="Back" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <H2 numberOfLines={1}>Pocket Survival Card</H2>
          <Muted numberOfLines={1}>
            {practice.country.flag} {practice.country.name} · {offlineReady ? 'Saved offline ✓' : 'Loading…'}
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
          <Card style={styles.banner}>
            <Body style={styles.bold}>Works offline & in airplane mode</Body>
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
