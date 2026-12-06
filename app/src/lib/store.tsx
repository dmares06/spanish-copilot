/**
 * Everything the app remembers about the learner: settings, progress and saved phrases.
 * Kept on the device, and mirrored to the learner's account when they have one.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { supabase, useSession } from './auth';
import { bumpStreak, dayKey, gradeCard, newCard, XP, type Card, type Streak } from './progress';
import type { Phrase } from './types';

const STORAGE_KEY = 'copiloto.state.v1';
const MAX_PHRASES = 500;

export type SavedPhrase = Phrase & { language: string; card: Card };
export type SceneRecord = { stars: number; plays: number };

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
  updatedAt: number;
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
  updatedAt: 0,
};

type Store = {
  state: AppState;
  ready: boolean;
  set: (patch: Partial<AppState>) => void;
  finishScene: (o: { scenarioId: string; stars: number; xp: number; isDaily: boolean }) => void;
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
  const { userId } = useSession();

  // Load what was saved on this device.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => raw && setState({ ...INITIAL, ...JSON.parse(raw) }))
      .catch(() => {}) // unreadable data: start fresh
      .finally(() => setReady(true));
  }, []);

  // Every change is stamped, saved on the device, and (shortly after) to the account.
  const change = useCallback((update: (s: AppState) => AppState) => {
    setState((s) => ({ ...update(s), updatedAt: Date.now() }));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

  // When an account appears, take whichever copy is newer.
  const pulledFor = useRef<string | null>(null);
  useEffect(() => {
    if (!supabase || !userId || !ready || pulledFor.current === userId) return;
    pulledFor.current = userId;
    supabase
      .from('progress')
      .select('data')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data }) => {
        const remote = data?.data as AppState | undefined;
        if (remote) setState((local) => (remote.updatedAt > local.updatedAt ? { ...INITIAL, ...remote } : local));
      });
  }, [userId, ready]);

  useEffect(() => {
    if (!supabase || !userId || !ready || pulledFor.current !== userId || state.updatedAt === 0) return;
    const timer = setTimeout(() => {
      supabase!.from('progress').upsert({ user_id: userId, data: state, updated_at: new Date(state.updatedAt).toISOString() }).then();
    }, 2000);
    return () => clearTimeout(timer);
  }, [state, userId, ready]);

  const store = useMemo<Store>(
    () => ({
      state,
      ready,
      set: (patch) => change((s) => ({ ...s, ...patch })),

      finishScene: ({ scenarioId, stars, xp, isDaily }) =>
        change((s) => {
          const key = sceneKey(s.language, scenarioId);
          const before = s.scenes[key] ?? { stars: 0, plays: 0 };
          return {
            ...s,
            xp: s.xp + xp,
            streak: bumpStreak(s.streak),
            dailyDone: isDaily ? dayKey() : s.dailyDone,
            scenes: { ...s.scenes, [key]: { stars: Math.max(before.stars, stars), plays: before.plays + 1 } },
          };
        }),

      savePhrase: (phrase) =>
        change((s) => {
          if (s.phrases.some((p) => p.language === s.language && p.text === phrase.text)) return s;
          const saved: SavedPhrase = { ...phrase, language: s.language, card: newCard() };
          return { ...s, phrases: [saved, ...s.phrases].slice(0, MAX_PHRASES) };
        }),

      removePhrase: (text) => change((s) => ({ ...s, phrases: s.phrases.filter((p) => !(p.language === s.language && p.text === text)) })),

      gradePhrase: (text, knewIt) =>
        change((s) => ({
          ...s,
          xp: s.xp + (knewIt ? XP.review : 0),
          streak: bumpStreak(s.streak),
          phrases: s.phrases.map((p) => (p.language === s.language && p.text === text ? { ...p, card: gradeCard(p.card, knewIt) } : p)),
        })),

      reset: async () => {
        pulledFor.current = null;
        setState(INITIAL);
        await AsyncStorage.removeItem(STORAGE_KEY);
      },
    }),
    [state, ready, change],
  );

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}
