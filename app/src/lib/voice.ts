/** Speaking (a natural voice from the server, or the device's built-in one) and listening (record, then transcribe). */
import { createAudioPlayer, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, type AudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { api, ApiError } from './api';
import type { Voice } from './types';

const MAX_RECORDING_MS = 30_000;

// Speech doesn't need music quality: mono 16 kHz keeps uploads small and fast.
const RECORDING = { ...RecordingPresets.HIGH_QUALITY, sampleRate: 16_000, numberOfChannels: 1, bitRate: 32_000 };

let line = 0; // the latest thing asked to be said; anything older must stay silent
let playing: { player: AudioPlayer; discard: () => void } | null = null;

let forget = () => {}; // drops the callback of whatever is being said now

/**
 * Runs `onDone` once: when `finish` is called, or after `wait` ms if the device never reports the end.
 * If speech is stopped first, `onDone` never runs.
 */
function once(onDone: (() => void) | undefined, wait: number) {
  let pending = onDone;
  const finish = () => {
    clearTimeout(timer);
    pending?.();
    pending = undefined;
  };
  const timer = setTimeout(finish, wait);
  forget = () => {
    clearTimeout(timer);
    pending = undefined;
  };
  return finish;
}

export function stopSpeaking() {
  line++;
  forget();
  Speech.stop();
  playing?.player.remove();
  playing?.discard();
  playing = null;
}

/** Says a phrase aloud with the device's own voice for the locale, replacing anything already being said. */
export function say(text: string, locale: string, rate = 1, onDone?: () => void) {
  stopSpeaking();
  // The wait covers devices with no voice installed for the language, which never report the end.
  const done = once(onDone, 3000 + text.length * 120);
  Speech.speak(text, { language: locale, rate, onDone: done, onError: done });
}

/** Which natural voice to use: the learner's choice, or one matching the character. Null means the device's voice. */
export function chooseVoice(setting: string, gender: Voice['gender'] | undefined, voices: Voice[]): string | null {
  if (setting === 'phone') return null;
  const chosen = voices.find((v) => v.id === setting) ?? voices.find((v) => v.gender === gender) ?? voices[0];
  return chosen?.id ?? null;
}

/**
 * Says a line with a natural voice. If that isn't possible (offline, allowance used up, service down)
 * the device's voice says it instead, so a conversation never goes silent.
 * Resolves with the natural-voice replies left this month, or null if unknown.
 */
export async function sayNaturally(text: string, voice: string, language: string, locale: string, rate = 1, onDone?: () => void): Promise<number | null> {
  stopSpeaking();
  const mine = line;
  try {
    const { audio, left } = await api.speech(text, language, voice, rate);
    if (mine !== line) return left; // something newer is being said
    const source = await audioSource(audio);
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (mine !== line) return source.discard(), left;

    const player = createAudioPlayer(source.uri);
    playing = { player, discard: source.discard };
    const done = once(onDone, 8000 + text.length * 150);
    player.addListener('playbackStatusUpdate', (status) => status.didJustFinish && done());
    player.play();
    return left;
  } catch (e) {
    if (mine === line) say(text, locale, rate, onDone);
    return e instanceof ApiError && e.status === 402 ? 0 : null;
  }
}

/** Puts downloaded audio where the player can read it. `discard` frees it afterwards. */
async function audioSource(audio: ArrayBuffer): Promise<{ uri: string; discard: () => void }> {
  if (Platform.OS === 'web') {
    const uri = URL.createObjectURL(new Blob([audio], { type: 'audio/mpeg' }));
    return { uri, discard: () => URL.revokeObjectURL(uri) };
  }
  const file = new File(Paths.cache, `line-${line}.mp3`);
  await file.write(new Uint8Array(audio));
  return { uri: file.uri, discard: () => file.exists && file.delete() };
}

export type VoiceState = 'idle' | 'recording' | 'transcribing';

/**
 * Microphone input. `start()` begins recording; `finish()` stops and resolves with what was said
 * ('' if nothing was understood). Recording stops by itself after 30 seconds.
 */
export function useVoiceInput(language: string, onAutoFinish: (text: string) => void, onError: (message: string) => void) {
  const recorder = useAudioRecorder(RECORDING);
  const [state, setState] = useState<VoiceState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);

  const finish = useCallback(async (): Promise<string> => {
    if (timer.current) clearTimeout(timer.current);
    if (!recorder.isRecording) return '';
    setState('transcribing');
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }); // back to the loudspeaker
      return recorder.uri ? await api.transcribe(recorder.uri, language) : '';
    } catch (e) {
      onError(e instanceof ApiError ? e.message : "Couldn't process that recording. Try again.");
      return '';
    } finally {
      setState('idle');
    }
  }, [recorder, language, onError]);

  const start = useCallback(async () => {
    if (busy.current || recorder.isRecording) return;
    busy.current = true;
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) return onError('Allow microphone access in Settings to practice out loud, or type instead.');
      stopSpeaking();
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setState('recording');
      timer.current = setTimeout(() => finish().then(onAutoFinish), MAX_RECORDING_MS);
    } catch {
      onError("Couldn't start the microphone. Try again, or type instead.");
    } finally {
      busy.current = false;
    }
  }, [recorder, finish, onAutoFinish, onError]);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  return { state, start, finish };
}
