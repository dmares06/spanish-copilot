/** Calls to the conversation model, and tolerant parsing of what it returns. */
import { fail } from './errors';

export type Message = { role: 'system' | 'user' | 'assistant'; content: string };
export type Phrase = { text: string; translation: string; romanization?: string };

/** Runs a chat completion that should return a JSON object. Returns the raw text. */
export async function complete(env: Env, system: string, messages: Message[], maxTokens = 500): Promise<string> {
  if (!env.STT_API_KEY) fail(503, 'The conversation service is not configured.');

  const payload: Record<string, unknown> = {
    model: env.LLM_MODEL,
    messages: [{ role: 'system', content: system }, ...messages],
    temperature: 0.7,
    // GPT-OSS counts reasoning tokens against the completion limit.
    max_completion_tokens: maxTokens + 512,
    reasoning_effort: 'low',
    include_reasoning: false,
    response_format: { type: 'json_object' },
  };
  const send = () =>
    fetch(`${env.GROQ_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.STT_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(45_000),
    });

  let response: Response;
  try {
    response = await send();
    if (response.status === 400) {
      // Some models don't support JSON mode; the prompt still asks for JSON.
      delete payload.response_format;
      response = await send();
    }
  } catch {
    fail(502, 'Could not reach the conversation service. Try again.');
  }

  if (!response.ok) {
    // Details (bad key, no credits) belong in the server log, not in the app.
    console.error(`LLM error ${response.status}`); // the body can echo what the learner said, so it is not logged
    if ([401, 402, 403].includes(response.status)) {
      fail(503, 'The conversation service needs attention. Please contact support.');
    }
    fail(502, 'The conversation service is unavailable. Try again in a moment.');
  }
  const body = (await response.json().catch(() => null)) as { choices?: { finish_reason?: string; message?: { content?: unknown } }[] } | null;
  if (body?.choices?.[0]?.finish_reason === 'length') fail(502, 'The conversation reply was cut short. Try again.');
  const content = body?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') fail(502, 'The conversation service returned an unexpected response.');
  return content;
}

/** Parses a JSON object out of a model response, tolerating code fences and stray text. */
export function parseObject(raw: string): Record<string, unknown> | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    const data: unknown = JSON.parse(raw.slice(start, end + 1));
    return data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function text(value: unknown, limit = 600): string {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

/** Keeps only well-formed {text, translation, romanization?} entries. */
export function phrases(items: unknown, limit: number): Phrase[] {
  const out: Phrase[] = [];
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || typeof item !== 'object' || !text(item.text)) continue;
    const phrase: Phrase = { text: text(item.text, 200), translation: text(item.translation, 200) };
    if (text(item.romanization)) phrase.romanization = text(item.romanization, 300);
    out.push(phrase);
  }
  return out.slice(0, limit);
}

export function strings(items: unknown, limit: number): string[] {
  return (Array.isArray(items) ? items : []).map((s) => text(s, 300)).filter(Boolean).slice(0, limit);
}
