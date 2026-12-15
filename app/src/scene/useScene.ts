/** One practice session, from briefing to results. All conversation state lives here. */
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useAccount } from '@/lib/account';
import { api, ApiError } from '@/lib/api';
import { useCatalog } from '@/lib/catalog';
import { earnsDailyBonus, starsFor, xpFor } from '@/lib/progress';
import { useStore } from '@/lib/store';
import { TRIP_SCENE_IDS } from '@/lib/trip';
import type { Country, Language, Level, Phrase, Picture, Review, Scenario, SceneRef, SceneStart, Turn } from '@/lib/types';
import { chooseVoice, discardRecordings, playRecording, say, sayNaturally, stopSpeaking } from '@/lib/voice';

export type Message = Phrase & { id: number; role: 'user' | 'assistant'; correction?: string; pictures?: Picture[]; audioUri?: string };
export type Phase = 'loading' | 'briefing' | 'talking' | 'results';
export type Outcome = { isDaily: boolean; stars: number; xp: number; independent: boolean };

const VOICE_USED_UP = "This month's natural voice is used up, so you'll hear your phone's voice. You can add more in Settings.";

type Setup = { scenario: Scenario | null; custom: string; words: Phrase[]; scenarioIndex: number; scenarioCount: number; language: Language; country: Country; level: Level };

export function useScene({ scenario, custom: described, words, language, country, level }: Setup) {
  const { state, finishScene } = useStore();
  const { account, refresh: refreshAccount, setVoiceLeft } = useAccount();
  const { catalog } = useCatalog();
  const [phase, setPhase] = useState<Phase>('loading');
  const [start, setStart] = useState<SceneStart | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [goalsDone, setGoalsDone] = useState<number[]>([]);
  const [hints, setHints] = useState<Phrase[]>([]);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsUpgrade, setNeedsUpgrade] = useState(false); // the error is the free plan's limit
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [listenCue, setListenCue] = useState(0); // goes up each time a line has been heard out: the learner's turn
  const nextId = useRef(1);
  const attempt = useRef(0);
  const finished = useRef(false);
  const alive = useRef(true);
  const focused = useRef(true);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));
  const pictured = useRef(new Set<string>()); // words already shown with a picture in this conversation
  const recordings = useRef<string[]>([]);
  const { immersion } = state;

  const report = useCallback((e: unknown) => {
    if (!alive.current) return;
    setError((e as Error).message);
    setNeedsUpgrade(e instanceof ApiError && e.code === 'upgrade');
  }, []);
  const clearError = useCallback(() => (setError(null), setNeedsUpgrade(false)), []);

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

  const cueLearner = useCallback(() => alive.current && setListenCue((n) => n + 1), []);

  /**
   * Says one of the character's lines: with a natural voice while this month's allowance lasts, else the phone's.
   * When the line has been heard out it is the learner's turn, unless `onDone` says what happens instead.
   */
  const speak = useCallback(
    (text: string, onDone: () => void = cueLearner, rate = level.speech_rate) => {
      if (!focused.current || !alive.current) return;
      const voice = language.natural_voice ? chooseVoice(state.voice, start?.gender, catalog?.voices ?? []) : null;
      if (!voice || account?.voice_left === 0) return say(text, country.locale, rate, onDone);
      sayNaturally(text, voice, language.code, country.locale, rate, onDone).then((left) => {
        if (left === null) return;
        setVoiceLeft(left);
        if (left === 0 && alive.current) setError(VOICE_USED_UP);
      });
    },
    [language, country, level, start, catalog, state.voice, account?.voice_left, setVoiceLeft, cueLearner],
  );

  const fetchStart = useCallback(() => {
    api
      .start({ ...ref, name: '' })
      .then((data) => alive.current && (setStart(data), setPhase('briefing'), refreshAccount()))
      .catch(report);
    // The scene is fixed for the life of this screen; reloading is explicit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = useCallback(() => (clearError(), setPhase('loading'), fetchStart()), [clearError, fetchStart]);

  useEffect(() => {
    alive.current = true;
    fetchStart();
    return () => {
      alive.current = false;
      stopSpeaking();
      discardRecordings(recordings.current);
      recordings.current = [];
    };
  }, [fetchStart]);

  const begin = useCallback(() => {
    if (!start) return;
    attempt.current++;
    finished.current = false;
    clearError();
    // The opening's meaning is in English, so immersion leaves it out.
    setMessages([{ ...start.opening, translation: immersion ? '' : start.opening.translation, id: nextId.current++, role: 'assistant' }]);
    pictured.current.clear();
    setHints(start.hints);
    setGoalsDone([]);
    setHintsUsed(0);
    setOutcome(null);
    setReview(null);
    setPhase('talking');
    speak(start.opening.text);
  }, [start, speak, immersion, clearError]);

  const finish = useCallback(() => {
    if (finished.current || busy || !history.some((turn) => turn.role === 'user')) return;
    finished.current = true;
    const current = attempt.current;
    stopSpeaking();
    const plan = state.trip ? state.trip.ids ?? TRIP_SCENE_IDS : undefined;
    const isDaily = !!scenario && earnsDailyBonus(scenario.id, plan, state.dailyDone, goalsDone.length, goals.length);
    const result = {
      stars: starsFor(goalsDone.length, goals.length, hintsUsed),
      xp: xpFor({ goalsDone: goalsDone.length, goalCount: goals.length, difficulty: scenario?.difficulty ?? 1, hintsUsed, isDaily, isCustom: goals.length === 0 }),
    };

    setPhase('results');
    const independent = goals.length > 0 && goalsDone.length === goals.length && hintsUsed === 0
      && history.filter(turn => turn.role === 'user').length >= 2;
    setOutcome({ ...result, independent, isDaily });
    const missed = goals.findIndex((_, index) => !goalsDone.includes(index + 1));
    finishScene({ focus: missed < 0 ? undefined : missed, opening: start?.opening, scenarioId: ref.scenario_id, ...result, isDaily, independent });
    api
      .review(ref, history)
      .then((r) => alive.current && current === attempt.current && setReview(r))
      .catch((e) => { if (current === attempt.current) report(e); });
  }, [busy, scenario, state.trip, start, state.dailyDone, goalsDone, goals, hintsUsed, finishScene, ref, history, report]);

  // When the scene ends naturally the goodbye is heard first, so results are shown from a
  // callback that runs later. It reaches the newest `finish` through this ref.
  const latestFinish = useRef(finish);
  useEffect(() => {
    latestFinish.current = () => void (phase === 'talking' && finish());
  }, [finish, phase]);

  /** The learner said something. Returns false if it could not be sent (the text is not lost: the caller keeps it). */
  const send = useCallback(
    async (text: string, audioUri?: string): Promise<boolean> => {
      if (busy || !text.trim()) return false;
      stopSpeaking();
      setBusy(true);
      clearError();
      if (audioUri) recordings.current.push(audioUri);
      const mine: Message = { id: nextId.current++, role: 'user', text: text.trim(), translation: '', audioUri };
      setMessages((m) => [...m, mine]);
      try {
        const result = await api.turn(ref, history, mine.text, goalsDone, immersion);
        if (!alive.current) return true;
        // Each thing is pictured once per conversation, the first time it comes up.
        const pictures = (result.pictures ?? []).filter((p) => {
          const word = p.word.toLowerCase();
          return !pictured.current.has(word) && pictured.current.add(word);
        });
        setMessages((m) => [
          ...m.map((x) => (x.id === mine.id && result.correction ? { ...x, correction: result.correction } : x)),
          { ...result.reply, pictures, id: nextId.current++, role: 'assistant' },
        ]);
        setGoalsDone(result.goals_done);
        setHints(result.hints);
        speak(result.reply.text, result.done ? () => alive.current && latestFinish.current() : undefined);
        return true;
      } catch (e) {
        if (alive.current) setMessages((m) => m.filter((x) => x.id !== mine.id));
        report(e);
        return false;
      } finally {
        if (alive.current) setBusy(false);
      }
    },
    [busy, ref, history, goalsDone, immersion, speak, report, clearError],
  );

  /** The learner asked for help. Uses the hints that came with the last reply, or fetches some. */
  const askForHints = useCallback(async () => {
    setHintsUsed((n) => n + 1);
    if (hints.length) return;
    try {
      const fresh = await api.hints(ref, history);
      if (alive.current) setHints(fresh);
    } catch (e) {
      report(e);
    }
  }, [hints, ref, history, report]);

  const playMine = useCallback((uri: string) => {
    playRecording(uri);
  }, []);

  return { tripScene: !!state.trip?.ids?.includes(ref.scenario_id), revealMeaning: () => setHintsUsed(n => n + 1), phase, start, custom, goals, messages, goalsDone, hints, hintsUsed, busy, error, needsUpgrade, outcome, review, listenCue, load, begin, send, askForHints, finish, speak, playMine, clearError };
}

export type SceneSession = ReturnType<typeof useScene>;
