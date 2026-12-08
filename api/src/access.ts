/**
 * Who is calling, and how much they may use.
 *
 * Each install of the app gets an anonymous session: a signed token naming a random user id.
 * It carries no personal data; its job is to let limits apply per person.
 */
import { sign, verify } from 'hono/jwt';

import { fail } from './errors';

const SESSION_SECONDS = 365 * 24 * 60 * 60;
const today = () => new Date().toISOString().slice(0, 10); // quotas reset at midnight UTC

function secret(env: Env): string {
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) fail(503, 'The server is not configured.');
  return env.SESSION_SECRET;
}

/** Creates a new anonymous session. Limited per network address so sessions can't be minted in bulk. */
export async function createSession(env: Env, address: string): Promise<string> {
  const { success } = await env.SIGNUPS.limit({ key: address });
  if (!success) fail(429, 'Too many new sessions from this network. Try again in a minute.');
  const now = Math.floor(Date.now() / 1000);
  return sign({ sub: crypto.randomUUID(), iat: now, exp: now + SESSION_SECONDS }, secret(env), 'HS256');
}

/** Returns the caller's user id from their session token, and applies the per-minute limit. */
export async function requireUser(env: Env, authorization: string | undefined): Promise<string> {
  const [scheme, token] = (authorization ?? '').split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) fail(401, 'Session missing.');
  const key = secret(env);
  let user: unknown;
  try {
    user = (await verify(token, key, 'HS256')).sub; // also rejects expired tokens
  } catch {
    fail(401, 'Session expired.');
  }
  if (typeof user !== 'string' || !user) fail(401, 'Session expired.');

  const { success } = await env.RATE.limit({ key: user });
  if (!success) fail(429, "You're going very fast. Wait a few seconds and try again.");
  return user;
}

/**
 * Counts one model call against the user's daily allowance and the allowance for everyone together.
 * The second is the ceiling on what a day can cost, whatever happens.
 */
export async function useTurn(env: Env, user: string): Promise<void> {
  const count = env.DB.prepare(
    'insert into usage (user_id, day, turns) values (?, ?, 1) on conflict (user_id, day) do update set turns = turns + 1 returning turns',
  );
  const day = today();
  const [mine, everyone] = await env.DB.batch<{ turns: number }>([count.bind(user, day), count.bind('*', day)]);
  if (mine.results[0].turns > Number(env.TURNS_PER_DAY)) fail(429, "You've reached today's practice limit. Come back tomorrow!");
  if (everyone.results[0].turns > Number(env.GLOBAL_TURNS_PER_DAY)) fail(429, 'Copiloto is at capacity today. Please try again tomorrow.');
}

const VOICE_COUNT =
  'insert into voice_usage (user_id, period, replies) values (?, ?, 1) on conflict (user_id, period) do update set replies = replies + 1 returning replies';

/**
 * Counts one natural-voice reply against the user's monthly allowance, and against a daily ceiling for
 * everyone together. Returns how many replies the user has left this month.
 * Running out is not an error for the learner: the app carries on with the phone's own voice.
 */
export async function useVoiceReply(env: Env, user: string): Promise<number> {
  const count = env.DB.prepare(VOICE_COUNT);
  const day = today();
  const [mine, everyone] = await env.DB.batch<{ replies: number }>([count.bind(user, day.slice(0, 7)), count.bind('*', day)]);
  const left = Number(env.VOICE_REPLIES_PER_MONTH) - mine.results[0].replies;
  if (left < 0) fail(402, "You've used this month's natural voice.");
  if (everyone.results[0].replies > Number(env.GLOBAL_VOICE_REPLIES_PER_DAY)) fail(503, 'Natural voices are at capacity today.');
  return left;
}

/** Gives back a reply that was counted but could not be spoken. */
export async function refundVoiceReply(env: Env, user: string): Promise<void> {
  const day = today();
  const undo = env.DB.prepare('update voice_usage set replies = replies - 1 where user_id = ? and period = ?');
  await env.DB.batch([undo.bind(user, day.slice(0, 7)), undo.bind('*', day)]);
}

/** Removes counters from previous days and months (run daily). */
export async function forgetOldUsage(env: Env): Promise<void> {
  const day = today();
  await env.DB.batch([
    env.DB.prepare('delete from usage where day < ?').bind(day),
    env.DB.prepare('delete from voice_usage where period < ?').bind(day.slice(0, 7)),
  ]);
}
