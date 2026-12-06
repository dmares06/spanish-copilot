/** Speech recognition: the app uploads a short recording, we return what was said. */
import { fail } from './errors';

const MAX_AUDIO_BYTES = 4 * 1024 * 1024; // about a minute of compressed speech, with headroom
const AUDIO_TYPE = /^(audio\/|video\/(mp4|webm))/;

export async function transcribe(env: Env, audio: File, languageCode: string): Promise<string> {
  if (!env.STT_API_KEY) fail(503, 'Speech recognition is not configured.');
  if (!AUDIO_TYPE.test(audio.type)) fail(415, 'Unsupported audio format.');
  if (audio.size > MAX_AUDIO_BYTES) fail(413, 'That recording is too long. Keep it under a minute.');
  if (audio.size === 0) fail(400, 'The recording was empty.');

  const form = new FormData();
  form.append('file', audio, audio.name || 'speech.m4a');
  form.append('model', env.STT_MODEL);
  // Naming the language stops the model from "hearing" the learner's native language.
  form.append('language', languageCode);
  form.append('response_format', 'json');
  form.append('temperature', '0');

  let response: Response;
  try {
    response = await fetch(`${env.STT_BASE_URL}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.STT_API_KEY}` },
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    fail(502, 'Could not reach speech recognition. Try again.');
  }
  if (!response.ok) {
    console.error(`STT error ${response.status}: ${(await response.text()).slice(0, 300)}`);
    fail(502, 'Speech recognition is unavailable. Try again, or type instead.');
  }
  const body = (await response.json().catch(() => null)) as { text?: unknown } | null;
  if (typeof body?.text !== 'string') fail(502, 'Speech recognition returned an unexpected response.');
  return body.text.trim();
}
