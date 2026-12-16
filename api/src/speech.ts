/** Speech recognition: the app uploads a short recording, we return what was said. */
import { fail } from './errors';

const MAX_AUDIO_BYTES = 1024 * 1024; // 30 seconds of the phone's recording is about 500 KB
const MAX_TEXT = 600; // what one line of conversation may hold
const AUDIO_TYPE = /^(audio\/|video\/(mp4|webm))/;
const MIN_RETRY_BYTES = 2_000; // a header-only file has nothing to hear on a second pass

export async function transcribe(env: Env, audio: File, languageCode: string): Promise<string> {
  if (!env.STT_API_KEY) fail(503, 'Speech recognition is not configured.');
  if (!AUDIO_TYPE.test(audio.type)) fail(415, 'Unsupported audio format.');
  if (audio.size > MAX_AUDIO_BYTES) fail(413, 'That recording is too long. Keep it under 30 seconds.');
  if (audio.size === 0) fail(400, 'The recording was empty.');

  const name = audio.name || 'speech.m4a';
  const type = audio.type || 'audio/mp4';
  const bytes = await audio.arrayBuffer();
  const file = () => new File([bytes.slice(0)], name, { type });

  // Naming the language stops the model from "hearing" the learner's native language.
  const heard = await recognize(env, file(), name, languageCode);
  // A locked language makes the recognizer return nothing for a short or accented reply,
  // which the app shows as "didn't catch that" even when the words are in the recording.
  if (heard || bytes.byteLength < MIN_RETRY_BYTES) return heard;
  return recognize(env, file(), name, null);
}

async function recognize(env: Env, audio: File, name: string, languageCode: string | null): Promise<string> {
  const form = new FormData();
  form.append('file', audio, name);
  form.append('model', env.STT_MODEL);
  if (languageCode) form.append('language', languageCode);
  form.append('response_format', 'json');

  let response: Response;
  try {
    response = await fetch(`${env.GROQ_BASE_URL}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.STT_API_KEY}` },
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    fail(502, 'Could not reach speech recognition. Try again.');
  }
  if (!response.ok) {
    console.error(`STT error ${response.status}`); // the body can echo what the learner said, so it is not logged
    fail(502, 'Speech recognition is unavailable. Try again, or type instead.');
  }
  const body = (await response.json().catch(() => null)) as { text?: unknown } | null;
  if (typeof body?.text !== 'string') fail(502, 'Speech recognition returned an unexpected response.');
  return body.text.trim().slice(0, MAX_TEXT);
}
