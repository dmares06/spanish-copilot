/** Natural voices: the character's lines, read aloud by a text-to-speech provider (ElevenLabs). */
import { fail } from './errors';

/** The voices a learner can choose from. `provider_id` stays on the server. */
export const VOICES = [
  { id: 'sarah', name: 'Sarah', gender: 'female', provider_id: 'EXAVITQu4vr4xnSDxMaL' },
  { id: 'jessica', name: 'Jessica', gender: 'female', provider_id: 'cgSgspJ2msm6clMCkdW9' },
  { id: 'matilda', name: 'Matilda', gender: 'female', provider_id: 'XrExE9yKIg1WjnnlVkGX' },
  { id: 'george', name: 'George', gender: 'male', provider_id: 'JBFqnCBsd6RMkjVDRZzb' },
  { id: 'brian', name: 'Brian', gender: 'male', provider_id: 'nPczCjzI2devNBz1zQrb' },
  { id: 'liam', name: 'Liam', gender: 'male', provider_id: 'TX3LPaxmHKxFdv7VOQHJ' },
] as const;
export type Voice = (typeof VOICES)[number];

/** Languages the speech model cannot speak. The app uses the phone's own voice for these. */
export const NO_NATURAL_VOICE = new Set(['th']);

/** Turns a line into speech. Returns MP3 audio as it is produced. */
export async function speak(env: Env, text: string, voice: Voice, languageCode: string, speed: number): Promise<ReadableStream> {
  if (!env.TTS_API_KEY) fail(503, 'Natural voices are not configured.');
  let response: Response;
  try {
    // 22 kHz at 32 kbps is plenty for speech and keeps each reply around 20 KB.
    response = await fetch(`${env.TTS_BASE_URL}/text-to-speech/${voice.provider_id}?output_format=mp3_22050_32`, {
      method: 'POST',
      headers: { 'xi-api-key': env.TTS_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, model_id: env.TTS_MODEL, language_code: languageCode, voice_settings: { speed } }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    fail(502, 'Could not reach the voice service.');
  }
  if (!response.ok || !response.body) {
    console.error(`TTS error ${response.status}`); // the body can echo what the learner said, so it is not logged
    fail(502, 'The voice service is unavailable.');
  }
  return response.body;
}
