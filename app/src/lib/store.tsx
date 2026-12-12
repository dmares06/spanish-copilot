/**
 * Everything the app remembers about the learner: settings, progress and saved phrases.
 * Kept on this device only.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { hydratePlaces, type PlaceTrip, type SavedPlace } from './places';
import { bumpStreak, dayKey, gradeCard, newCard, XP, type Card, type Streak } from './progress';
import type { Phrase } from './types';

const STORAGE_KEY = 'copiloto.state.v1';
const MAX_PHRASES = 500;

export type SavedPhrase = Phrase & { language: string; card: Card };
export type SceneRecord = { stars: number; plays: number; independent?: boolean };
export type TripPlan = PlaceTrip;

export type AppState = {
  onboarded: boolean;
  language: string;
  country: string;
  level: string;
  xp: number;
  streak: Streak;
  scenes: Record<string, SceneRecord>; // keyed by `${language}:${scenarioId}`
  phrases: SavedPhrase[];
  dailyDone: string; // the last day the daily scene was completed
  reminderHour: number | null;
  voice: string; // 'auto' (match the character), a voice id, or 'phone' (the phone's built-in voice)
  handsFree: boolean; // the microphone opens by itself after each reply and hears when the learner stops
  immersion: boolean; // no English during a conversation
  trip: TripPlan | null;
  places: SavedPlace[]; // language + country setups the learner can switch between
};

const INITIAL: AppState = {
  onboarded: false,
  language: 'es',
  country: '',
  level: 'beginner',
  xp: 0,
  streak: { count: 0, last: '' },
  scenes: {},
  phrases: [],
  dailyDone: '',
  reminderHour: null,
  voice: 'auto',
  handsFree: true,
  immersion: false,
  trip: null,
  places: [],
};

type Store = {
  state: AppState;
  ready: boolean;
  set: (patch: Partial<AppState>) => void;
  earn: (xp: number) => void; // XP for practice outside a scene; counts toward the streak
  finishScene: (o: { scenarioId: string; independent: boolean; stars: number; xp: number; isDaily: boolean }) => void;
  savePhrase: (phrase: Phrase) => void;
  removePhrase: (text: string) => void;
  gradePhrase: (text: string, knewIt: boolean) => void;
  reset: () => Promise<void>;
};

const StoreContext = createContext<Store | null>(null);

export const sceneKey = (language: string, scenarioId: string) => `${language}:${scenarioId}`;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(INITIAL);
  const [ready, setReady] = useState(false);

  // Load what was saved on this device, and save every change back.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as Partial<AppState>;
        const merged = { ...INITIAL, ...parsed };
        setState({ ...merged, places: hydratePlaces(merged) });
      })
      .catch(() => {}) // unreadable data: start fresh
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

  const store = useMemo<Store>(
    () => ({
      state,
      ready,
      set: (patch) => setState((s) => ({ ...s, ...patch })),
      earn: (xp) => setState((s) => ({ ...s, xp: s.xp + xp, streak: bumpStreak(s.streak) })),

      finishScene: ({ scenarioId, independent, stars, xp, isDaily }) =>
        setState((s) => {
          const key = sceneKey(s.language, scenarioId);
          const before = s.scenes[key] ?? { stars: 0, plays: 0 };
          const scenes = { ...s.scenes, [key]: { stars: Math.max(before.stars, stars), plays: before.plays + 1 } };
          if (s.trip?.planId && s.trip.ids?.includes(scenarioId)) {
            const tripKey = sceneKey(s.trip.planId, scenarioId);
            const previous = s.scenes[tripKey];
            scenes[tripKey] = {
              stars: Math.max(stars, previous?.stars ?? 0),
              plays: (previous?.plays ?? 0) + 1,
              independent: independent || !!previous?.independent,
            };
          }
          return {
            ...s,
            xp: s.xp + xp,
            streak: bumpStreak(s.streak),
            dailyDone: isDaily ? dayKey() : s.dailyDone,
            scenes,
          };
        }),

      savePhrase: (phrase) =>
        setState((s) => {
          if (s.phrases.some((p) => p.language === s.language && p.text === phrase.text)) return s;
          const saved: SavedPhrase = { ...phrase, language: s.language, card: newCard() };
          return { ...s, phrases: [saved, ...s.phrases].slice(0, MAX_PHRASES) };
        }),

      removePhrase: (text) => setState((s) => ({ ...s, phrases: s.phrases.filter((p) => !(p.language === s.language && p.text === text)) })),

      gradePhrase: (text, knewIt) =>
        setState((s) => ({
          ...s,
          xp: s.xp + (knewIt ? XP.review : 0),
          streak: bumpStreak(s.streak),
          phrases: s.phrases.map((p) => (p.language === s.language && p.text === text ? { ...p, card: gradeCard(p.card, knewIt) } : p)),
        })),

      reset: async () => {
        setState(INITIAL);
        await AsyncStorage.removeItem(STORAGE_KEY);
      },
    }),
    [state, ready],
  );

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}
