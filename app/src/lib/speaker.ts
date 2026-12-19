/**
 * One way to say anything out loud: the natural voice (ElevenLabs) for every line,
 * and the phone's own voice only when the natural voice can't speak (offline, the month's
 * allowance used up, the service down, or a language it doesn't support).
 */
import { useCallback } from 'react';

import { useAccount } from './account';
import { useCatalog } from './catalog';
import { usePractice } from './selectors';
import { useStore } from './store';
import { chooseVoice, say, sayNaturally } from './voice';

type Options = {
  rate?: number; // defaults to the learner's chosen speed
  onDone?: () => void;
  english?: boolean; // coaching said in English rather than the language being learned
  gender?: 'female' | 'male'; // match a character when the learner chose "Auto"
};

const SLOWEST = 0.7; // the natural voice's speed range
const FASTEST = 1.2;

export function useSpeaker() {
  const { state } = useStore();
  const { catalog } = useCatalog();
  const { account, setVoiceLeft } = useAccount();
  const practice = usePractice();

  return useCallback(
    (text: string, { rate, onDone, english = false, gender }: Options = {}) => {
      if (!practice || !text.trim()) return onDone?.();
      const locale = english ? 'en-US' : practice.country.locale;
      const pace = rate ?? practice.level.speech_rate;
      const natural = english || practice.language.natural_voice;
      const voice = natural ? chooseVoice(state.voice, gender, catalog?.voices ?? []) : null;
      if (!voice || account?.voice_left === 0) return say(text, locale, pace, onDone);
      const speed = Math.min(FASTEST, Math.max(SLOWEST, pace));
      void sayNaturally(text, voice, english ? 'en' : practice.language.code, locale, speed, onDone).then(
        (left) => left !== null && setVoiceLeft(left),
      );
    },
    [practice, state.voice, catalog, account?.voice_left, setVoiceLeft],
  );
}
