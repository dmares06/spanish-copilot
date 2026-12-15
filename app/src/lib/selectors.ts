/** Small lookups over the catalog and the learner's settings. */
import { useMemo } from 'react';

import { useCatalog } from './catalog';
import { rates, speedFor, type Speed } from './speed';
import { useStore } from './store';
import type { Country, Language, Level } from './types';

const NO_SPACES = new Set(['japanese', 'chinese', 'thai']); // scripts written without spaces between words

/** The language, country and level the learner is practicing, or null until the catalog has loaded. */
export function usePractice(): { language: Language; country: Country; level: Level; speed: Speed; baseRate: number; byCharacter: boolean } | null {
  const { catalog } = useCatalog();
  const { state } = useStore();
  return useMemo(() => {
    if (!catalog) return null;
    const language = catalog.languages.find((l) => l.code === state.language) ?? catalog.languages[0];
    const country = language.countries.find((c) => c.id === state.country) ?? language.countries[0];
    const level = catalog.levels.find((l) => l.id === state.level) ?? catalog.levels[0];
    const speed = speedFor(state.speed, level.speech_rate);
    return { language, country, speed, baseRate: level.speech_rate, level: { ...level, speech_rate: rates[speed] }, byCharacter: NO_SPACES.has(language.script) };
  }, [catalog, state.language, state.country, state.level, state.speed]);
}
