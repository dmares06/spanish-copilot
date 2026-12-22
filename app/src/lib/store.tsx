/**
 * Everything the app remembers about the learner: settings, progress and saved phrases.
 * Kept on this device only.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { Speed } from './speed';
import { describeLearner, track } from './analytics';
import { useCatalog } from './catalog';
import { api } from './api';
import { rankCheer } from './badges';
import { hydratePlaces, type PlaceTrip, type SavedPlace } from './places';
import { appendLog, bumpStreak, dayKey, gradeCard, newCard, rankFor, XP, type Card, type LogEntry, type Streak } from './progress';
import { schedulePractice } from './reminders';
import { tripReadiness } from './trip';
import type { Phrase } from './types';

const STORAGE_KEY = 'copiloto.state.v1';
const MAX_PHRASES = 500;

export type SavedPhrase = Phrase & { language: string; card: Card };
/** `independent`: every goal met with no hints. `twist`: every goal met in a twist challenge. */
export type SceneRecord = { focus?: number; stars: number; plays: number; independent?: boolean; twist?: boolean };
export type TripPlan = PlaceTrip;

export type ListeningCard = { scope: string; id: string; line: Phrase; day: string };
export type AppState = {
  buddyEnabled?: boolean;
  seen?: string[]; // one-time tips and offers already shown (see lib/tips.ts)
  buddyPracticeAt?: number;
  goalReminders?: boolean;
  listening: ListeningCard[];
  reminderAnchor?: string;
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
  speed?: Speed;
  voice: string; // 'auto' (match the character), a voice id, or 'phone' (the phone's built-in voice)
  handsFree: boolean; // the microphone opens by itself after each reply and hears when the learner stops
  immersion: boolean; // no English during a conversation
  trip: TripPlan | null;
  places: SavedPlace[]; // language + country setups the learner can switch between
  log: LogEntry[]; // finished conversations, to show the learner how they are improving
  conversations?: number; // conversations finished, ever (older installs: counted from `scenes`)
  bestStreak?: number; // the longest run of practice days
  badges?: Record<string, string>; // badge id -> the day it was earned
  cheer?: string[]; // badges and ranks earned but not celebrated yet
};

const INITIAL: AppState = {
  listening: [],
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
  log: [],
};

type Store = {
  state: AppState;
  ready: boolean;
  set: (patch: Partial<AppState>) => void;
  markSeen: (...ids: string[]) => void; // a one-time tip or offer has been shown
  earn: (xp: number) => void; // XP for practice outside a scene; counts toward the streak
  finishScene: (o: { focus?: number; opening?: Phrase; scenarioId: string; independent: boolean; twist: boolean; stars: number; xp: number; isDaily: boolean; hints: number; goals: number; total: number }) => void;
  savePhrase: (phrase: Phrase) => void;
  removePhrase: (text: string) => void;
  gradePhrase: (text: string, knewIt: boolean) => void;
  reset: () => Promise<void>;
};

const StoreContext = createContext<Store | null>(null);

export const sceneKey = (language: string, scenarioId: string) => `${language}:${scenarioId}`;

/** Conversations finished. Installs from before this was counted add up their plays (a trip plan keeps a second copy, left out). */
export const conversationsIn = (s: Pick<AppState, 'conversations' | 'scenes'>) =>
  s.conversations ?? Object.entries(s.scenes).reduce((n, [key, record]) => n + (key.startsWith('trip-') ? 0 : record.plays), 0);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(INITIAL);
  const { catalog } = useCatalog();
  const [ready, setReady] = useState(false);

  // Load what was saved on this device, and save every change back.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as Partial<AppState>;
        const merged = { ...INITIAL, ...parsed };
        if (merged.reminderHour !== null) {
          // Migrate legacy repeating reminders without prompting for permission.
          const anchor = [merged.reminderAnchor ?? '', merged.streak.last].sort().pop() || dayKey();
          merged.reminderAnchor = anchor;

        }
        setState({ ...merged, places: hydratePlaces(merged) });
      })
      .catch(() => {}) // unreadable data: start fresh
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

  const scope = state.trip?.planId ?? state.language;
  const nextId = state.goalReminders && state.trip ? tripReadiness(state.scenes, scope, state.trip.ids).nextId : null;
  const nextScene = catalog?.scenarios.find(item => item.id === nextId);
  const focus = nextId ? state.scenes[sceneKey(scope, nextId)]?.focus : undefined;
  const goal = nextScene && (focus === undefined ? nextScene.title : nextScene.goals[focus]);
  // Keep a fixed anchor even as the next goal changes. Opening the app cannot extend the schedule.
  useEffect(() => {
    if (!ready || state.reminderHour === null) return;
    const anchor = [state.reminderAnchor ?? '', state.streak.last].sort().pop();
    if (anchor) void schedulePractice(state.reminderHour, anchor, goal).catch(() => {});
  }, [ready, state.reminderHour, state.reminderAnchor, state.streak.last, goal]);

  // Offline check-ins are retried only on the same UTC day. No personal progress is uploaded.
  useEffect(() => {
    if (!state.buddyEnabled || !state.buddyPracticeAt || new Date(state.buddyPracticeAt).toISOString().slice(0, 10) !== new Date().toISOString().slice(0, 10)) return;
    void api.buddy('practice').then(result => {
      if (result.status === 'none') setState(s => s.buddyPracticeAt === state.buddyPracticeAt ? { ...s, buddyEnabled: false } : s);
    }).catch(() => {});
  }, [state.buddyPracticeAt, state.buddyEnabled]);

  // Analytics: what is being practiced goes with every event, and rank ups are counted.
  const { rank } = rankFor(state.xp);
  const hasTrip = !!state.trip;
  const lastRankXp = useRef<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    describeLearner({ language: state.language, country: state.country, level: state.level, rank: rank.name, has_trip: hasTrip });
    if (lastRankXp.current !== null && rank.xp > lastRankXp.current) {
      track('rank_up', { rank: rank.name, xp: state.xp });
      setState((s) => ({ ...s, cheer: [...(s.cheer ?? []), rankCheer(rank.name)] }));
    }
    lastRankXp.current = rank.xp;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- xp is only reported alongside a new rank
  }, [ready, state.language, state.country, state.level, rank, hasTrip]);

  // Stays the same function across state changes, so effects can depend on it without re-running each time.
  const set = useCallback((patch: Partial<AppState>) => setState((s) => ({ ...s, ...patch })), []);

  const markSeen = useCallback((...ids: string[]) => setState((s) => {
    const fresh = ids.filter((id) => !s.seen?.includes(id));
    return fresh.length ? { ...s, seen: [...(s.seen ?? []), ...fresh] } : s;
  }), []);

  const store = useMemo<Store>(
    () => ({
      state,
      ready,
      set,
      markSeen,
      earn: (xp) => setState((s) => ({ ...s, xp: s.xp + xp, buddyPracticeAt: s.buddyEnabled ? Date.now() : undefined, streak: bumpStreak(s.streak) })),

      finishScene: ({ focus, opening, scenarioId, independent, twist, stars, xp, isDaily, hints, goals, total }) =>
        setState((s) => {
          const key = sceneKey(s.language, scenarioId);
          const scope = s.trip?.planId ?? s.language + ':' + s.country;
          const listening = opening?.translation && scenarioId !== 'custom'
            ? [{ scope, id: scenarioId, line: opening, day: dayKey() },
              ...s.listening.filter(c => c.scope !== scope || c.id !== scenarioId)].slice(0, 24)
            : s.listening;
          const before = s.scenes[key] ?? { stars: 0, plays: 0 };
          const cleared = total > 0 && goals >= total;
          const scenes = { ...s.scenes, [key]: {
            ...before,
            stars: Math.max(before.stars, stars),
            plays: before.plays + 1,
            independent: independent || before.independent || undefined,
            twist: (twist && cleared) || before.twist || undefined,
          } };
          if (s.trip?.planId && s.trip.ids?.includes(scenarioId)) {
            const tripKey = sceneKey(s.trip.planId, scenarioId);
            const previous = s.scenes[tripKey];
            scenes[tripKey] = {
              focus: independent || previous?.independent ? undefined : focus,
              stars: Math.max(stars, previous?.stars ?? 0),
              plays: (previous?.plays ?? 0) + 1,
              independent: independent || !!previous?.independent,
            };
          }
          return {
            ...s,
            listening,
            xp: s.xp + xp,
            buddyPracticeAt: s.buddyEnabled ? Date.now() : undefined, streak: bumpStreak(s.streak),
            dailyDone: isDaily ? dayKey() : s.dailyDone,
            scenes,
            log: total > 0 ? appendLog(s.log, { day: dayKey(), hints, goals, total, solo: independent }) : s.log,
            conversations: conversationsIn(s) + 1,
          };
        }),

      savePhrase: (phrase) =>
        setState((s) => {
          if (s.phrases.some((p) => p.language === s.language && p.text === phrase.text)) return s;
          const saved: SavedPhrase = { ...phrase, language: s.language, card: newCard() };
          return { ...s, phrases: [saved, ...s.phrases].slice(0, MAX_PHRASES) };
        }),

      removePhrase: (text) => setState((s) => ({ ...s, phrases: s.phrases.filter((p) => !(p.language === s.language && p.text === text)) })),

      gradePhrase: (text, knewIt) => {
        track('phrase_reviewed', { knew_it: knewIt });
        setState((s) => ({
          ...s,
          xp: s.xp + (knewIt ? XP.review : 0),
          buddyPracticeAt: s.buddyEnabled ? Date.now() : undefined, streak: bumpStreak(s.streak),
          phrases: s.phrases.map((p) => (p.language === s.language && p.text === text ? { ...p, card: gradeCard(p.card, knewIt) } : p)),
        }));
      },

      reset: async () => {
        setState(INITIAL);
        await AsyncStorage.removeItem(STORAGE_KEY);
      },
    }),
    [state, ready, set, markSeen],
  );

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}
