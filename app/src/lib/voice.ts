/** Speaking (a natural voice from the server, or the device's built-in one) and listening (record, then transcribe). */
import { createAudioPlayer, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, setIsAudioActiveAsync, useAudioRecorder, type AudioPlayer, type AudioRecorder } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { api, ApiError } from './api';
import { hear, newEar } from './turnTaking';
import type { Voice } from './types';

const MAX_RECORDING_MS = 30_000;
const LEVEL_CHECK_MS = 100; // how often hands-free listening reads the microphone level
const MIC_SETTLE_MS = 250; // let the session switch from playback to the microphone before any audio is written
const MIN_AUDIO_BYTES = 800; // smaller than this is a header with no speech in it

// Keep the preset rate. A 16 kHz override makes iOS and Android write a file the recognizer
// treats as silence, while the level meter still hears the voice — so every turn ends as "didn't catch that".
const RECORDING = {
  ...RecordingPresets.HIGH_QUALITY,
  isMeteringEnabled: true,
  android: { ...RecordingPresets.HIGH_QUALITY.android, audioSource: 'voice_recognition' as const },
};

/** Records from the phone itself. A connected headset would otherwise take the mic while the learner speaks into the phone. */
function selectPhoneMicrophone(recorder: AudioRecorder) {
  try {
    const phone = recorder.getAvailableInputs().find((input) => /built-?in/i.test(input.type));
    if (phone) recorder.setInput(phone.uid);
  } catch {
    // The system route is fine when the phone's own mic can't be selected.
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const PLAYBACK = { allowsRecording: false, playsInSilentMode: true, interruptionMode: 'doNotMix' as const, shouldRouteThroughEarpiece: false };

/**
 * Recording uses play-and-record with Bluetooth. iOS then reports the network as offline
 * until that session is fully dropped, so the next request looks like a lost connection.
 */
async function releaseMicrophone() {
  try {
    await setAudioModeAsync(PLAYBACK);
    await setIsAudioActiveAsync(false);
  } catch {
    // The recording is already on disk; the upload should still be attempted.
  }
}

/** Turns the speaker back on after `releaseMicrophone`, so a reply can be heard. */
async function enableSpeaker() {
  try {
    await setIsAudioActiveAsync(true);
    await setAudioModeAsync(PLAYBACK);
  } catch {
    // Playback still attempts; the phone's own voice does not depend on this.
  }
}

/** True when the file is large enough to contain speech, not just a container header. */
async function recordingHasAudio(uri: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web') return (await (await fetch(uri)).blob()).size > MIN_AUDIO_BYTES;
    const file = new File(uri);
    return file.exists && (file.size ?? 0) > MIN_AUDIO_BYTES;
  } catch {
    return true;
  }
}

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
  const mine = line;
  void enableSpeaker().then(() => {
    if (mine !== line) return;
    // The wait covers devices with no voice installed for the language, which never report the end.
    const done = once(onDone, 3000 + text.length * 120);
    Speech.speak(text, { language: locale, rate, onDone: done, onError: done });
  });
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
    await enableSpeaker();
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

/** Plays back one of the learner's own recorded turns so they can compare with the native voice. */
export async function playRecording(uri: string, onDone?: () => void): Promise<void> {
  stopSpeaking();
  const mine = line;
  try {
    await enableSpeaker();
    if (mine !== line) return;
    const player = createAudioPlayer(uri);
    playing = { player, discard: () => {} };
    const done = once(onDone, 32_000);
    player.addListener('playbackStatusUpdate', (status) => status.didJustFinish && done());
    player.play();
  } catch {
    onDone?.();
  }
}

/** Deletes cached turn recordings when leaving a scene. */
export function discardRecordings(uris: string[]) {
  if (Platform.OS === 'web') return;
  for (const uri of uris) {
    try {
      const f = new File(uri);
      if (f.exists) f.delete();
    } catch {
      // ignore cleanup failures
    }
  }
}

export type VoiceState = 'idle' | 'recording' | 'transcribing';

/**
 * Microphone input. `start()` begins recording; `finish()` stops and resolves with what was said
 * ('' if nothing was understood, null if nothing was being recorded); `cancel()` stops and throws
 * the recording away. Recording stops by itself after 30 seconds.
 *
 * With `handsFree`, the recording also ends by itself: once the learner has spoken and then paused
 * for `pauseMs` (reported through `onAutoFinish`), or if they never start (`onNobody`).
 */
export function useVoiceInput(
  language: string,
  onAutoFinish: (text: string, audioUri?: string) => void,
  onError: (message: string) => void,
  handsFree?: { pauseMs: number; onNobody: () => void } | null,
  keepRecording = false,
) {
  const on = { autoFinish: onAutoFinish, error: onError, nobody: handsFree?.onNobody };
  const pauseMs = handsFree?.pauseMs ?? null;
  const recorder = useAudioRecorder(RECORDING);
  const [state, setState] = useState<VoiceState>('idle');
  const timers = useRef<{ limit?: ReturnType<typeof setTimeout>; meter?: ReturnType<typeof setInterval> }>({});
  const busy = useRef(false);
  const finishing = useRef(false); // a tap and the pause detector can both try to finish the same recording
  const attempt = useRef(0); // which start() is current: cancelling or leaving the screen abandons one still starting up
  const lastUri = useRef<string | null>(null);
  // The timers outlive a render, so they reach the newest callbacks through this ref.
  const latest = useRef(on);
  useEffect(() => {
    latest.current = on;
  });

  const stopTimers = useCallback(() => {
    clearTimeout(timers.current.limit);
    clearInterval(timers.current.meter);
    timers.current = {};
  }, []);

  /** Stops recording and gives the loudspeaker back. Returns false if nothing was being recorded. */
  const stopRecording = useCallback(async (): Promise<boolean> => {
    attempt.current++;
    stopTimers();
    if (!recorder.isRecording) return false;
    await recorder.stop();
    await releaseMicrophone();
    return true;
  }, [recorder, stopTimers]);

  const finish = useCallback(async (): Promise<string | null> => {
    if (!recorder.isRecording || finishing.current) return null;
    finishing.current = true;
    lastUri.current = null;
    setState('transcribing');
    try {
      await stopRecording();
      const rawUri = recorder.uri;
      if (keepRecording && rawUri) {
        if (Platform.OS === 'web') {
          lastUri.current = rawUri;
        } else {
          try {
            const copy = new File(Paths.cache, `mine-${Date.now()}.m4a`);
            new File(rawUri).copy(copy);
            lastUri.current = copy.uri;
          } catch {
            lastUri.current = null;
          }
        }
      }
      if (!rawUri || !(await recordingHasAudio(rawUri))) {
        latest.current.error("The microphone didn't pick anything up. Try again.");
        return null;
      }
      return await api.transcribe(rawUri, language);
    } catch (e) {
      latest.current.error(e instanceof ApiError ? e.message : "Couldn't process that recording. Try again.");
      return null;
    } finally {
      finishing.current = false;
      setState('idle');
    }
  }, [recorder, language, stopRecording, keepRecording]);

  const cancel = useCallback(async () => {
    try {
      if (await stopRecording()) setState('idle');
    } catch {
      setState('idle'); // the recording is being thrown away either way
    }
  }, [stopRecording]);

  const start = useCallback(async () => {
    if (busy.current || recorder.isRecording) return;
    busy.current = true;
    const mine = ++attempt.current;
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) return latest.current.error('Allow microphone access in Settings to practice out loud, or type instead.');
      stopSpeaking();
      await setIsAudioActiveAsync(true);
      // Exclusive focus, through the speaker. Mixing with the line that just played leaves the
      // session on a playback route, and the recording is silence.
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, interruptionMode: 'doNotMix', shouldRouteThroughEarpiece: false });
      await recorder.prepareToRecordAsync();
      if (mine !== attempt.current) return void (await releaseMicrophone());
      selectPhoneMicrophone(recorder);
      await wait(MIC_SETTLE_MS);
      if (mine !== attempt.current) return void (await releaseMicrophone());
      recorder.record();
      if (!recorder.isRecording) {
        await releaseMicrophone();
        return latest.current.error("Couldn't start the microphone. Try again, or type instead.");
      }
      setState('recording');
      const autoFinish = () => finish().then((text) => text !== null && latest.current.autoFinish(text, lastUri.current ?? undefined));
      timers.current.limit = setTimeout(autoFinish, MAX_RECORDING_MS);
      if (pauseMs === null) return;

      let ear = newEar();
      let last = Date.now();
      let first = true;
      timers.current.meter = setInterval(() => {
        const level = recorder.getStatus().metering;
        if (level === undefined) return; // no level meter here: the learner taps to finish
        const now = Date.now();
        if (first) return void ((first = false), (last = now)); // Android's first reading is always silence, whatever the room
        const heard = hear(ear, level, now - last, pauseMs);
        ear = heard.ear;
        last = now;
        if (heard.verdict === 'finished') autoFinish();
        else if (heard.verdict === 'nobody') cancel().then(() => latest.current.nobody?.());
      }, LEVEL_CHECK_MS);
    } catch {
      if (mine === attempt.current) await releaseMicrophone();
      latest.current.error("Couldn't start the microphone. Try again, or type instead.");
    } finally {
      busy.current = false;
    }
  }, [recorder, pauseMs, finish, cancel]);

  // Leaving the screen closes the microphone.
  useEffect(
    () => () => {
      stopRecording().catch(() => {});
    },
    [stopRecording],
  );

  return { state, start, finish, cancel, lastUri };
}
