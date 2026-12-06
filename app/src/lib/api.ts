/** The only place the app talks to the Copiloto API. */
import { Platform } from 'react-native';

import type { Catalog, Phrase, Review, SceneRef, SceneStart, Turn, TurnResult } from './types';

const BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const TIMEOUT_MS = 50_000;

/** An error whose message is safe to show to the learner. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

let getToken: () => Promise<string | null> = async () => null;

/** Lets the auth module supply the signed-in user's access token. */
export function setTokenProvider(provider: () => Promise<string | null>) {
  getToken = provider;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(BASE_URL + path, { ...init, headers, signal: controller.signal });
  } catch {
    throw new ApiError("Can't connect. Check your internet and try again.", 0);
  } finally {
    clearTimeout(timer);
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = typeof body?.detail === 'string' ? body.detail : 'Something went wrong. Try again.';
    throw new ApiError(detail, response.status);
  }
  return body as T;
}

function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

export const api = {
  catalog: () => request<Catalog>('/v1/catalog'),

  start: (scene: SceneRef) => post<SceneStart>('/v1/scenes/start', scene),

  turn: (scene: SceneRef, history: Turn[], text: string, goalsDone: number[]) =>
    post<TurnResult>('/v1/scenes/turn', { ...scene, history, text, goals_done: goalsDone }),

  hints: (scene: SceneRef, history: Turn[]) =>
    post<{ hints: Phrase[] }>('/v1/scenes/hints', { ...scene, history }).then((r) => r.hints),

  review: (scene: SceneRef, history: Turn[]) => post<Review>('/v1/scenes/review', { ...scene, history }),

  /** Uploads a recording and returns what was said. */
  async transcribe(uri: string, language: string): Promise<string> {
    const form = new FormData();
    form.append('language', language);
    if (Platform.OS === 'web') {
      const blob = await (await fetch(uri)).blob();
      form.append('audio', blob, 'speech.webm');
    } else {
      // React Native's FormData uploads a local file from this descriptor.
      form.append('audio', { uri, name: 'speech.m4a', type: 'audio/m4a' } as unknown as Blob);
    }
    return (await request<{ text: string }>('/v1/transcribe', { method: 'POST', body: form })).text;
  },

  deleteAccount: () => request<{ deleted: true }>('/v1/account', { method: 'DELETE' }),
};
