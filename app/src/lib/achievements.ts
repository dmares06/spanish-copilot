/** Reads the learner's accomplishments from what is saved on the device, and records new badges. */
import { useEffect, useMemo } from 'react';

import { newBadges, weekProgress, type Facts } from './badges';
import { useCatalog } from './catalog';
import { currentStreak, dayKey } from './progress';
import { conversationsIn, sceneKey, useStore, type AppState } from './store';
import { tripReadiness } from './trip';
import type { Scenario } from './types';

export function factsFor(state: AppState, scenarios: readonly Scenario[], today = dayKey()): Facts {
  const records = Object.entries(state.scenes).filter(([key]) => !key.startsWith('trip-')).map(([, record]) => record);
  const played = (s: Scenario) => (state.scenes[sceneKey(state.language, s.id)]?.plays ?? 0) > 0;
  const categories = new Map<string, boolean>();
  for (const s of scenarios) categories.set(s.category, (categories.get(s.category) ?? true) && played(s));
  const trip = state.trip ? tripReadiness(state.scenes, state.trip.planId ?? state.language, state.trip.ids) : null;
  return {
    bestStreak: Math.max(state.bestStreak ?? 0, currentStreak(state.streak, today)),
    conversations: conversationsIn(state),
    solo: records.filter((r) => r.independent).length,
    twists: records.filter((r) => r.twist).length,
    phrases: state.phrases.length,
    categoryDone: [...categories.values()].some(Boolean),
    tripDone: !!trip && trip.total > 0 && trip.done === trip.total,
    weekDone: weekProgress(state.log.map((entry) => entry.day), today).met,
  };
}

/**
 * The learner's accomplishments, kept up to date: a newly earned badge is saved with today's date
 * and queued to be celebrated, and the best streak is remembered after the streak itself ends.
 */
export function useAchievements(): Facts {
  const { state, ready, set } = useStore();
  const { catalog } = useCatalog();
  const facts = useMemo(() => factsFor(state, catalog?.scenarios ?? []), [state, catalog]);
  const earned = useMemo(() => newBadges(facts, state.badges ?? {}), [facts, state.badges]);

  useEffect(() => {
    if (!ready || (!earned.length && facts.bestStreak === (state.bestStreak ?? 0))) return;
    const day = dayKey();
    set({
      bestStreak: facts.bestStreak,
      ...(earned.length && {
        badges: { ...state.badges, ...Object.fromEntries(earned.map((id) => [id, day])) },
        cheer: [...(state.cheer ?? []), ...earned],
      }),
    });
  }, [ready, earned, facts.bestStreak, state.bestStreak, state.badges, state.cheer, set]);

  return facts;
}
