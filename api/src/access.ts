/**
 * Who is calling, and how much they may use.
 *
 * Each install of the app gets an anonymous session: a signed token naming a random user id.
 * It carries no personal data; its job is to let limits and purchases apply per person.
 *
 * Limits come in two sizes, free and paid (see billing.ts), plus ceilings for everyone together.
 * Free users draw from their own pool, so heavy free use can never crowd out people who pay.
 */
import { sign, verify } from 'hono/jwt';

import type { Account } from './billing';
import { fail } from './errors';

const SESSION_SECONDS = 365 * 24 * 60 * 60;
const RENEWAL_SECONDS = SESSION_SECONDS; // how long after it expires a token can still be renewed
const EVERYONE = '*';
const FREE_USERS = '*free';
const today = () => new Date().toISOString().slice(0, 10); // quotas reset at midnight UTC

function secret(env: Env): string {
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) fail(503, 'The server is not configured.');
  return env.SESSION_SECRET;
}

/** The user id a token was issued to, or null if we did not sign it. `grace` accepts one that expired up to that many seconds ago. */
async function userOf(token: string | undefined, key: string, grace = 0): Promise<string | null> {
  if (!token) return null;
  try {
    const { sub, exp } = await verify(token, key, { alg: 'HS256', exp: false });
    const expired = typeof exp !== 'number' || exp + grace < Date.now() / 1000;
    return !expired && typeof sub === 'string' && sub ? sub : null;
  } catch {
    return null;
  }
}

const bearer = (authorization: string | undefined) => {
  const [scheme, token] = (authorization ?? '').split(' ');
  return scheme?.toLowerCase() === 'bearer' ? token : undefined;
};

/**
 * Starts an anonymous session, or renews one: a caller who presents a token we signed, even an
 * expired one, keeps the same user id, so purchases stay attached to the install.
 * Limited per network address so sessions can't be minted in bulk.
 */
export async function createSession(env: Env, address: string, authorization?: string): Promise<string> {
  // An IPv6 network hands out addresses by the billion, so the limit applies to its /64 prefix.
  const network = address.includes(':') ? address.split(':').slice(0, 4).join(':') : address;
  const { success } = await env.SIGNUPS.limit({ key: network });
  if (!success) fail(429, 'Too many new sessions from this network. Try again in a minute.');
  const key = secret(env);
  const user = (await userOf(bearer(authorization), key, RENEWAL_SECONDS)) ?? crypto.randomUUID();
  const now = Math.floor(Date.now() / 1000);
  return sign({ sub: user, iat: now, exp: now + SESSION_SECONDS }, key, 'HS256');
}

/** Returns the caller's user id from their session token, and applies the per-minute limit. */
export async function requireUser(env: Env, authorization: string | undefined): Promise<string> {
  const token = bearer(authorization);
  if (!token) fail(401, 'Session missing.');
  const user = await userOf(token, secret(env));
  if (!user) fail(401, 'Session expired.');

  const { success } = await env.RATE.limit({ key: user });
  if (!success) fail(429, "You're going very fast. Wait a few seconds and try again.");
  return user;
}

// ── A new user's first day ───────────────────────────────────────────────────
const FIRST_SEEN =
  'insert into first_seen (user_id, day) values (?, ?) on conflict (user_id) do update set day = day returning day';

/** The UTC day the user was first seen, recording today if this is the first time. */
async function firstSeen(env: Env, user: string): Promise<string> {
  const day = today();
  return (await env.DB.prepare(FIRST_SEEN).bind(user, day).first<string>('day')) ?? day;
}

/** What the free plan allows a user: more on their first day, and extra natural voice in their first month. */
async function freeAllowance(env: Env, user: string) {
  const seen = await firstSeen(env, user);
  const firstDay = seen === today();
  return {
    firstDay,
    scenes: Number(firstDay ? env.FREE_SCENES_FIRST_DAY : env.FREE_SCENES_PER_DAY),
    turns: Number(firstDay ? env.FREE_TURNS_FIRST_DAY : env.FREE_TURNS_PER_DAY),
    voice: Number(env.FREE_VOICE_REPLIES_PER_MONTH) + (seen.slice(0, 7) === today().slice(0, 7) ? Number(env.FREE_VOICE_FIRST_MONTH_BONUS) : 0),
  };
}

// ── Conversation allowance (per day) ─────────────────────────────────────────
const COUNT_TURN =
  'insert into usage (user_id, day, turns) values (?, ?, 1) on conflict (user_id, day) do update set turns = turns + 1 returning turns';

/**
 * Counts one model call against the user's allowance (paid: per month, so a busy weekend is fine;
 * free: per day), then against the daily ceilings for everyone together. A request the user's own limit refuses never reaches the shared counters, so nobody
 * can fill them with refused requests.
 */
export async function useTurn(env: Env, user: string, account: Account): Promise<void> {
  const count = env.DB.prepare(COUNT_TURN);
  const day = today();
  // A paid user's counter is kept per month ("2026-12"), a free user's per day ("2026-12-19").
  const mine = (await count.bind(user, account.pro ? day.slice(0, 7) : day).first<number>('turns')) ?? 0;
  if (account.pro) {
    if (mine > Number(env.TURNS_PER_MONTH)) fail(429, "You've reached this month's practice limit. It resets on the 1st.");
  } else if (mine > (await freeAllowance(env, user)).turns) {
    fail(402, "That's today's free practice. Upgrade to keep going, or come back tomorrow.", 'upgrade');
  }

  const [everyone, free] = await env.DB.batch<{ turns: number }>([EVERYONE, ...(account.pro ? [] : [FREE_USERS])].map((who) => count.bind(who, day)));
  if (free && free.results[0].turns > Number(env.GLOBAL_FREE_TURNS_PER_DAY)) {
    fail(429, 'Free practice is full for today. Upgrade to practice any time, or come back tomorrow.', 'upgrade');
  }
  if (everyone.results[0].turns > Number(env.GLOBAL_TURNS_PER_DAY)) fail(429, `${env.APP_NAME} is at capacity today. Please try again tomorrow.`);
}

/** How many conversations a free user has started today. */
async function scenesToday(env: Env, user: string): Promise<number> {
  return (await env.DB.prepare('select scenes from usage where user_id = ? and day = ?').bind(user, today()).first<number>('scenes')) ?? 0;
}

/**
 * Free users may start a set number of conversations a day. This takes one of them; give it back
 * with `releaseScene` if the conversation could not be set up.
 */
export async function claimScene(env: Env, user: string, account: Account): Promise<void> {
  if (account.pro) return;
  const scenes = await env.DB.prepare(
    'insert into usage (user_id, day, turns, scenes) values (?, ?, 0, 1) on conflict (user_id, day) do update set scenes = scenes + 1 returning scenes',
  ).bind(user, today()).first<number>('scenes');
  const allowance = await freeAllowance(env, user);
  if ((scenes ?? 0) <= allowance.scenes) return;
  await releaseScene(env, user, account);
  fail(402, allowance.firstDay
    ? "You've had today's free conversations. From tomorrow you get one a day, or upgrade to keep practicing now."
    : "You've had today's free conversation. Upgrade to keep practicing, or come back tomorrow.", 'upgrade');
}

export async function releaseScene(env: Env, user: string, account: Account): Promise<void> {
  if (account.pro) return;
  await env.DB.prepare('update usage set scenes = scenes - 1 where user_id = ? and day = ? and scenes > 0').bind(user, today()).run();
}

// ── Natural-voice allowance (per month, then top-ups) ────────────────────────
const COUNT_VOICE =
  'insert into voice_usage (user_id, period, replies) values (?, ?, 1) on conflict (user_id, period) do update set replies = replies + 1 returning replies';
const SPEND_CREDIT =
  'update accounts set credits_used = credits_used + 1 where user_id = ?1 and credits_used < ?2 * (select count(*) from purchases where user_id = ?1) returning credits_used';

const voiceAllowance = async (env: Env, user: string, account: Account) =>
  account.pro ? Number(env.VOICE_REPLIES_PER_MONTH) : (await freeAllowance(env, user)).voice;

/** What `useVoiceReply` took, so it can be given back if the reply could not be spoken. */
export type VoiceReceipt = { left: number; from: 'month' | 'topup'; free: boolean };

/**
 * Counts one natural-voice reply: against the month's allowance first, then against top-ups.
 * Running out is not an error for the learner: the app carries on with the phone's own voice.
 */
export async function useVoiceReply(env: Env, user: string, account: Account): Promise<VoiceReceipt> {
  const count = env.DB.prepare(COUNT_VOICE);
  const day = today();
  const free = !account.pro;
  const [mine, everyone, freeUsers] = await env.DB.batch<{ replies: number }>([
    count.bind(user, day.slice(0, 7)),
    count.bind(EVERYONE, day),
    ...(free ? [count.bind(FREE_USERS, day)] : []),
  ]);
  const receipt: VoiceReceipt = { left: (await voiceAllowance(env, user, account)) - mine.results[0].replies + account.credits, from: 'month', free };
  const refuse = async (status: 402 | 503, detail: string): Promise<never> => {
    await refundVoiceReply(env, user, receipt);
    return fail(status, detail, 'voice_used_up');
  };

  if (everyone.results[0].replies > Number(env.GLOBAL_VOICE_REPLIES_PER_DAY)) await refuse(503, 'Natural voices are at capacity today.');
  if (free && freeUsers.results[0].replies > Number(env.GLOBAL_FREE_VOICE_REPLIES_PER_DAY)) await refuse(503, 'Natural voices are at capacity today.');
  if (receipt.left >= account.credits) return receipt; // within the month's allowance

  // The month is used up: spend a top-up reply if there is one.
  const spent = await env.DB.prepare(SPEND_CREDIT).bind(user, Number(env.TOPUP_REPLIES)).first();
  if (!spent) await refuse(402, "You've used this month's natural voice.");
  return { left: account.credits - 1, from: 'topup', free };
}

/** Gives back a reply that was counted but could not be spoken. */
export async function refundVoiceReply(env: Env, user: string, receipt: VoiceReceipt): Promise<void> {
  const day = today();
  const undo = env.DB.prepare('update voice_usage set replies = replies - 1 where user_id = ? and period = ? and replies > 0');
  await env.DB.batch([
    undo.bind(user, day.slice(0, 7)),
    undo.bind(EVERYONE, day),
    ...(receipt.free ? [undo.bind(FREE_USERS, day)] : []),
    ...(receipt.from === 'topup' ? [env.DB.prepare('update accounts set credits_used = credits_used - 1 where user_id = ? and credits_used > 0').bind(user)] : []),
  ]);
}

/** What the app shows the learner about their plan. */
export async function allowanceLeft(env: Env, user: string, account: Account): Promise<{ scenes_left: number | null; voice_left: number; first_day: boolean }> {
  const used = (await env.DB.prepare('select replies from voice_usage where user_id = ? and period = ?').bind(user, today().slice(0, 7)).first<number>('replies')) ?? 0;
  const free = await freeAllowance(env, user); // also records when a user is first seen
  return {
    scenes_left: account.pro ? null : Math.max(0, free.scenes - (await scenesToday(env, user))),
    voice_left: Math.max(0, (account.pro ? Number(env.VOICE_REPLIES_PER_MONTH) : free.voice) - used) + account.credits,
    first_day: free.firstDay,
  };
}

/** Removes counters from previous months (run daily). This month's are kept: paid allowances are monthly. */
export async function forgetOldUsage(env: Env): Promise<void> {
  const day = today();
  await env.DB.batch([
    env.DB.prepare('delete from usage where day < ?').bind(day.slice(0, 7)),
    env.DB.prepare('delete from voice_usage where period < ?').bind(day.slice(0, 7)),
  ]);
}
