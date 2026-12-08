/** One practice session, from briefing to results. All conversation state lives here. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { api } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { dailyIndex, dayKey, starsFor, xpFor } from '@/lib/progress';
import { useStore } from '@/lib/store';
import type { Country, Language, Level, Phrase, Review, Scenario, SceneRef, SceneStart, Turn } from '@/lib/types';
import { chooseVoice, say, sayNaturally, stopSpeaking } from '@/lib/voice';

export type Message = Phrase & { id: number; role: 'user' | 'assistant'; correction?: string };
export type Phase = 'loading' | 'briefing' | 'talking' | 'results';
export type Outcome = { stars: number; xp: number };

const VOICE_USED_UP = "This month's natural voice is used up, so you'll hear your phone's voice. Everything else works as before.";
const month = () => dayKey().slice(0, 7);

type Setup = { scenario: Scenario | null; custom: string; words: Phrase[]; scenarioIndex: number; scenarioCount: number; language: Language; country: Country; level: Level };

export function useScene({ scenario, custom: described, words, scenarioIndex, scenarioCount, language, country, level }: Setup) {
  const { state, set, finishScene } = useStore();
  const { catalog } = useCatalog();
  const [phase, setPhase] = useState<Phase>('loading');
  const [start, setStart] = useState<SceneStart | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [goalsDone, setGoalsDone] = useState<number[]>([]);
  const [hints, setHints] = useState<Phrase[]>([]);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const nextId = useRef(1);
  const alive = useRef(true);

  // A scene built from chosen words has no description until the API invents its setting.
  const custom = described || start?.setting || '';
  // The checklist: the scenario's goals, or using each chosen word (the API numbers them the same way).
  const goals = useMemo(() => scenario?.goals ?? words.map((w) => `Use “${w.text}” (${w.translation})`), [scenario, words]);
  const ref: SceneRef = useMemo(
    () => ({
      scenario_id: scenario?.id ?? 'custom',
      custom,
      words: scenario ? [] : words.map((w) => w.text),
      language: language.code,
      country: country.id,
      level: level.id,
      name: start?.name ?? '',
    }),
    [scenario, custom, words, language, country, level, start],
  );
  const history: Turn[] = useMemo(() => messages.map((m) => ({ role: m.role, content: m.text })), [messages]);

  /** Says one of the character's lines: with a natural voice while this month's allowance lasts, else the phone's. */
  const speak = useCallback(
    (text: string, onDone?: () => void) => {
      const voice = language.natural_voice ? chooseVoice(state.voice, start?.gender, catalog?.voices ?? []) : null;
      const usedUp = state.voiceLeft === 0 && state.voiceMonth === month();
      if (!voice || usedUp) return say(text, country.locale, level.speech_rate, onDone);
      sayNaturally(text, voice, language.code, country.locale, level.speech_rate, onDone).then((left) => {
        if (left === null) return;
        set({ voiceLeft: left, voiceMonth: month() });
        if (left === 0 && alive.current) setError(VOICE_USED_UP);
      });
    },
    [language, country, level, start, catalog, state.voice, state.voiceLeft, state.voiceMonth, set],
  );

  const load = useCallback(() => {
    setError(null);
    setPhase('loading');
    api
      .start({ ...ref, name: '' })
      .then((data) => alive.current && (setStart(data), setPhase('briefing')))
      .catch((e: Error) => alive.current && setError(e.message));
    // The scene is fixed for the life of this screen; reloading is explicit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
    return () => {
      alive.current = false;
      stopSpeaking();
    };
  }, [load]);

  const begin = useCallback(() => {
    if (!start) return;
    setMessages([{ ...start.opening, id: nextId.current++, role: 'assistant' }]);
    setHints(start.hints);
    setGoalsDone([]);
    setHintsUsed(0);
    setOutcome(null);
    setReview(null);
    setPhase('talking');
    speak(start.opening.text);
  }, [start, speak]);

  const finish = useCallback(() => {
    stopSpeaking();
    const isDaily = !!scenario && scenarioIndex === dailyIndex(scenarioCount) && state.dailyDone !== dayKey();
    const result = {
      stars: starsFor(goalsDone.length, goals.length, hintsUsed),
      xp: xpFor({ goalsDone: goalsDone.length, goalCount: goals.length, difficulty: scenario?.difficulty ?? 1, hintsUsed, isDaily, isCustom: goals.length === 0 }),
    };
    setOutcome(result);
    setPhase('results');
    finishScene({ scenarioId: ref.scenario_id, ...result, isDaily });
    api
      .review(ref, history)
      .then((r) => alive.current && setReview(r))
      .catch((e: Error) => alive.current && setError(e.message));
  }, [scenario, scenarioIndex, scenarioCount, state.dailyDone, goalsDone, goals.length, hintsUsed, finishScene, ref, history]);

  // The scene ended naturally: let the goodbye be heard, then show results.
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    if (ended && phase === 'talking') finish();
  }, [ended, phase, finish]);

  /** The learner said something. Returns false if it could not be sent (the text is not lost: the caller keeps it). */
  const send = useCallback(
    async (text: string): Promise<boolean> => {
      if (busy || !text.trim()) return false;
      stopSpeaking();
      setBusy(true);
      setError(null);
      const mine: Message = { id: nextId.current++, role: 'user', text: text.trim(), translation: '' };
      setMessages((m) => [...m, mine]);
      try {
        const result = await api.turn(ref, history, mine.text, goalsDone);
        if (!alive.current) return true;
        setMessages((m) => [
          ...m.map((x) => (x.id === mine.id && result.correction ? { ...x, correction: result.correction } : x)),
          { ...result.reply, id: nextId.current++, role: 'assistant' },
        ]);
        setGoalsDone(result.goals_done);
        setHints(result.hints);
        speak(result.reply.text, result.done ? () => setEnded(true) : undefined);
        return true;
      } catch (e) {
        if (alive.current) {
          setMessages((m) => m.filter((x) => x.id !== mine.id));
          setError((e as Error).message);
        }
        return false;
      } finally {
        if (alive.current) setBusy(false);
      }
    },
    [busy, ref, history, goalsDone, speak],
  );

  /** The learner asked for help. Uses the hints that came with the last reply, or fetches some. */
  const askForHints = useCallback(async () => {
    setHintsUsed((n) => n + 1);
    if (hints.length) return;
    try {
      const fresh = await api.hints(ref, history);
      if (alive.current) setHints(fresh);
    } catch (e) {
      if (alive.current) setError((e as Error).message);
    }
  }, [hints, ref, history]);

  return { phase, start, custom, goals, messages, goalsDone, hints, hintsUsed, busy, error, outcome, review, load, begin, send, askForHints, finish, speak, clearError: () => setError(null) };
}

export type SceneSession = ReturnType<typeof useScene>;
