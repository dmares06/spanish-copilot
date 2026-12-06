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

/** Removes counters from previous days (run daily). */
export async function forgetOldUsage(env: Env): Promise<void> {
  await env.DB.prepare('delete from usage where day < ?').bind(today()).run();
}
