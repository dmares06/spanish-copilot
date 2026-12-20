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

/**
 * Native speakers from the ElevenLabs Voice Library, by language and gender. The learner's chosen
 * voice picks the gender; a language listed here then speaks with a native voice instead of one of
 * the voices above. Library voices need a paid ElevenLabs plan: if a native voice is refused or
 * missing, the line is spoken with the learner's chosen voice instead, so nothing breaks.
 * Find more at elevenlabs.io/voice-library (filter by language, "native" accent) and add the id here.
 * These ids are candidates: listen to each before launch.
 */
export const NATIVE_VOICES: Partial<Record<string, { female?: string; male?: string }>> = {
  de: { female: 'v3V1d2rk6528UrLKRuy8', male: 'FTNCalFNG5bRnkkaP5Ug' }, // Susi, Otto
  ja: { female: 'B8gJV1IhpuegLxdpXFOE', male: '3JDquces8E8bkmvbh6Bc' }, // Kuon, Otani
};

/** The voice that says a line: a native speaker of the language when there is one, else the learner's choice. */
export const voiceFor = (voice: Voice, languageCode: string): string => NATIVE_VOICES[languageCode]?.[voice.gender] ?? voice.provider_id;

/**
 * How the voice is shaped. Higher stability keeps the tone even from line to line (less drift at
 * the end of a sentence); similarity keeps it close to the original speaker; speaker boost adds clarity.
 */
const VOICE_SETTINGS = { stability: 0.6, similarity_boost: 0.8, style: 0, use_speaker_boost: true };

/** Languages the speech model cannot speak. The app uses the phone's own voice for these. */
export const NO_NATURAL_VOICE = new Set(['th']);

/**
 * Turns a line into speech. Returns MP3 audio as it is produced, and whether the chosen voice stood in
 * for a native one that was refused (such audio should not be kept, so the native voice is heard once it works).
 */
export async function speak(env: Env, text: string, voice: Voice, languageCode: string, speed: number): Promise<{ audio: ReadableStream; stoodIn: boolean }> {
  if (!env.TTS_API_KEY) fail(503, 'Natural voices are not configured.');
  const native = voiceFor(voice, languageCode);
  const response = await request(env, native, text, languageCode, speed);
  if (response.ok && response.body) return { audio: response.body, stoodIn: false };
  // A library voice the plan can't use (402), or one that was removed (404 or 400): say it with the chosen voice.
  if (native !== voice.provider_id && [400, 402, 404].includes(response.status)) {
    console.error(`Native voice ${native} refused (${response.status}); using ${voice.id}`);
    const fallback = await request(env, voice.provider_id, text, languageCode, speed);
    if (fallback.ok && fallback.body) return { audio: fallback.body, stoodIn: true };
    console.error(`TTS error ${fallback.status}`);
    fail(502, 'The voice service is unavailable.');
  }
  console.error(`TTS error ${response.status}`); // the body can echo what the learner said, so it is not logged
  fail(502, 'The voice service is unavailable.');
}

async function request(env: Env, providerId: string, text: string, languageCode: string, speed: number): Promise<Response> {
  try {
    // 44.1 kHz at 64 kbps: clean speech without the muddy tail of lower bitrates, about 40 KB a reply.
    return await fetch(`${env.TTS_BASE_URL}/text-to-speech/${providerId}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'xi-api-key': env.TTS_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, model_id: env.TTS_MODEL, language_code: languageCode, voice_settings: { ...VOICE_SETTINGS, speed } }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    fail(502, 'Could not reach the voice service.');
  }
}
