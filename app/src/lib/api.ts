/** The only place the app talks to its API. */
import { File } from 'expo-file-system';
import { fetch as expoFetch } from 'expo/fetch';
import { Platform } from 'react-native';

import { clearToken, loadToken, saveToken } from './session';
import type { Account, Catalog, Phrase, Review, SceneRef, SceneStart, SurvivalPhrase, Turn, TurnResult, Word } from './types';

export const BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787').replace(/\/$/, '');
const TIMEOUT_MS = 50_000;
const SPEECH_TIMEOUT_MS = 12_000;

/** An error whose message is safe to show to the learner. */
export class ApiError extends Error {
  /** `code` says how the app should react: 'upgrade' means the free plan's limit was reached. */
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
}

let pendingSession: Promise<string> | null = null;

/**
 * Starts a session and saves its token. Given the previous token, the server renews it for the
 * same anonymous user, so purchases stay attached to this install. Concurrent callers share one request.
 */
function startSession(previous?: string | null): Promise<string> {
  pendingSession ??= send<{ token: string }>('/v1/session', { method: 'POST' }, previous ?? undefined)
    .then(async ({ token }) => (await saveToken(token), token))
    .finally(() => (pendingSession = null));
  return pendingSession;
}

const sessionToken = async () => (await loadToken()) ?? startSession();

/** Sends a request and returns the response if it succeeded. */
async function open(path: string, init: RequestInit, token?: string, timeout = TIMEOUT_MS, binary = false): Promise<Response> {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  let response: Response;
  try {
    const fetcher = binary ? (expoFetch as unknown as typeof fetch) : fetch;
    response = await fetcher(BASE_URL + path, { ...init, headers, signal: controller.signal });
  } catch (e) {
    if (controller.signal.aborted) throw new ApiError('That took too long. Try again.', 0);
    const message = e instanceof Error ? e.message : '';
    // Only a failed connection gets the internet message. Other throws (a body the
    // client could not encode, for one) used to be reported the same way.
    const offline = /network request failed|internet connection appears to be offline|network connection was lost|failed to connect|not connected to the internet|offline/i.test(message);
    throw new ApiError(offline ? "Can't connect. Check your internet and try again." : "Couldn't reach the server. Try again.", 0);
  } finally {
    clearTimeout(timer);
  }
  if (response.ok) return response;
  const body = await response.json().catch(() => null);
  throw new ApiError(typeof body?.detail === 'string' ? body.detail : 'Something went wrong. Try again.', response.status, typeof body?.code === 'string' ? body.code : undefined);
}

const send = async <T>(path: string, init: RequestInit, token?: string) => (await (await open(path, init, token)).json()) as T;

/** A request on behalf of the learner. If the session has expired, renews it and retries once. */
async function request(path: string, init: RequestInit = {}, timeout?: number, binary = false): Promise<Response> {
  try {
    return await open(path, init, await sessionToken(), timeout, binary);
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e;
    return open(path, init, await startSession(await loadToken()), timeout, binary);
  }
}

const asJson = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

const post = async <T>(path: string, body: unknown) => (await (await request(path, asJson(body))).json()) as T;

export type Buddy = { status: 'none' } | { status: 'pending'; expires: number; invite?: string }
  | { status: 'paired'; mine: boolean; theirs: boolean; streak: number };

export const api = {
  buddy: (action: 'status' | 'invite' | 'join' | 'practice' | 'leave', code?: string) =>
    post<Buddy>('/v1/buddy', { action, code }),
  pronunciation: (word: string, language: string, country: string) =>
    post<{ tip: string }>('/v1/pronunciation', { word, language, country }),
  /** The anonymous id of this install, which purchases are attached to. */
  async userId(): Promise<string> {
    const payload = (await sessionToken()).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).sub;
  },

  /** The learner's plan and what is left of their allowances. */
  account: async () => (await (await request('/v1/account')).json()) as Account,
  /** The same, after asking the store again. Call after a purchase or a restore. */
  syncAccount: () => post<Account>('/v1/account/sync', {}),
  /** Erases what the server holds about this install, then forgets the session. */
  async deleteAccount(): Promise<void> {
    if (await loadToken()) await request('/v1/account', { method: 'DELETE' }).catch(() => {});
    await clearToken();
  },

  catalog: () => send<Catalog>('/v1/catalog', {}),

  start: (scene: SceneRef) => post<SceneStart>('/v1/scenes/start', scene),

  turn: (scene: SceneRef, history: Turn[], text: string, goalsDone: number[], immersion: boolean) =>
    post<TurnResult>('/v1/scenes/turn', { ...scene, history, text, goals_done: goalsDone, immersion }),

  hints: (scene: SceneRef, history: Turn[]) =>
    post<{ hints: Phrase[] }>('/v1/scenes/hints', { ...scene, history }).then((r) => r.hints),

  review: (scene: SceneRef, history: Turn[]) => post<Review>('/v1/scenes/review', { ...scene, history }),

  vocabulary: (group: string, language: string, country: string) =>
    post<{ words: Word[] }>('/v1/vocabulary', { group, language, country }).then((r) => r.words),

  survival: (language: string, country: string) =>
    post<{ phrases: SurvivalPhrase[] }>('/v1/survival', { language, country }).then((r) => r.phrases),

  /**
   * A line read by a natural voice, as MP3. `left` is how many such replies remain this month
   * (null when unknown, as for a saved line, which costs nothing).
   * `saved` marks a fixed line (a phrase, a word): the server keeps its audio and replays it for free.
   * Fails fast: the caller falls back to the phone's own voice.
   */
  async speech(text: string, language: string, voice: string, speed: number, saved = false): Promise<{ audio: ArrayBuffer; left: number | null }> {
    const response = await request('/v1/speech', asJson({ text, language, voice, speed, saved }), SPEECH_TIMEOUT_MS, true);
    const left = Number(response.headers.get('X-Voice-Left') ?? NaN);
    return { audio: await response.arrayBuffer(), left: Number.isFinite(left) ? left : null };
  },

  /** Uploads a recording and returns what was said. */
  async transcribe(uri: string, language: string): Promise<string> {
    const form = new FormData();
    form.append('language', language);
    // Expo fetch reads File.bytes() directly. React Native's Blob rejects byte arrays.
    const native = Platform.OS !== 'web';
    if (native) form.append('audio', new File(uri));
    else form.append('audio', await (await fetch(uri)).blob(), 'speech.webm');
    const response = await request('/v1/transcribe', { method: 'POST', body: form }, TIMEOUT_MS, native);
    return ((await response.json()) as { text: string }).text;
  },
};
