/** Speaking (the device's built-in voices) and listening (record, then transcribe on the server). */
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';

import { api, ApiError } from './api';

const MAX_RECORDING_MS = 30_000;

// Speech doesn't need music quality: mono 16 kHz keeps uploads small and fast.
const RECORDING = { ...RecordingPresets.HIGH_QUALITY, sampleRate: 16_000, numberOfChannels: 1, bitRate: 32_000 };

/**
 * Says a phrase aloud in the given locale, replacing anything already being said.
 * `onDone` runs once: when speech ends, or after a generous wait if the device never reports it
 * (for example when it has no voice installed for the language).
 */
export function say(text: string, locale: string, rate = 1, onDone?: () => void) {
  Speech.stop();
  let pending = onDone;
  const done = () => {
    clearTimeout(fallback);
    pending?.();
    pending = undefined;
  };
  const fallback = setTimeout(done, 3000 + text.length * 120);
  Speech.speak(text, { language: locale, rate, onDone: done, onError: done });
}

export function stopSpeaking() {
  Speech.stop();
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
