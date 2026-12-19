/**
 * One way to say anything out loud: the natural voice (ElevenLabs) for every line,
 * and the phone's own voice only when the natural voice can't speak (offline, the month's
 * allowance used up, the service down, or a language it doesn't support).
 *
 * These are fixed lines (phrases, words, quiz answers), so the server keeps their audio:
 * after the first time anyone hears one, it replays for free. A conversation's replies are
 * spoken elsewhere (useScene) and not kept.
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
  const { setVoiceLeft } = useAccount();
  const practice = usePractice();

  return useCallback(
    (text: string, { rate, onDone, english = false, gender }: Options = {}) => {
      if (!practice || !text.trim()) return onDone?.();
      const locale = english ? 'en-US' : practice.country.locale;
      const pace = rate ?? practice.level.speech_rate;
      const natural = english || practice.language.natural_voice;
      const voice = natural ? chooseVoice(state.voice, gender, catalog?.voices ?? []) : null;
      // Tried even with no allowance left: a saved line still plays free. If it isn't saved yet, the phone's voice takes over.
      if (!voice) return say(text, locale, pace, onDone);
      const speed = Math.min(FASTEST, Math.max(SLOWEST, pace));
      void sayNaturally(text, voice, english ? 'en' : practice.language.code, locale, speed, onDone, true).then(
        (left) => left !== null && setVoiceLeft(left),
      );
    },
    [practice, state.voice, catalog, setVoiceLeft],
  );
}
