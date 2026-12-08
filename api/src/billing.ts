/**
 * What a user has paid for.
 *
 * Purchases happen in the app through the App Store; RevenueCat validates them. This module asks
 * RevenueCat what a user owns and keeps the answer in the `accounts` table, so most requests
 * need one database read and no outside call.
 *
 *   Paid plan ("pro"): an active subscription, or a trip pass bought in the last TRIP_PASS_DAYS days.
 *   Top-ups: each adds TOPUP_REPLIES natural-voice replies that do not expire.
 *
 * PAYMENTS is the switch. "off": there is no paywall and everyone gets the paid plan, for private
 * testing. "on": plans are enforced, and a missing store key stops the service rather than opening it.
 */
import { fail } from './errors';

export type Account = { pro: boolean; proUntil: string; credits: number };

const DAY_MS = 24 * 60 * 60 * 1000;
const FOREVER = '9999-12-31T00:00:00.000Z';
type Row = { pro_until: string; credits_used: number; checked_at: string; topups: number };

export function paymentsOn(env: Env): boolean {
  if ((env.PAYMENTS as string) !== 'on') return false;
  if (!env.REVENUECAT_API_KEY) fail(503, 'The server is not configured.');
  return true;
}

const READ =
  'select pro_until, credits_used, checked_at, (select count(*) from purchases where user_id = ?1) as topups from accounts where user_id = ?1';

function fromRow(env: Env, row: Row | null): Account {
  if (!row) return { pro: false, proUntil: '', credits: 0 };
  const credits = Math.max(0, row.topups * Number(env.TOPUP_REPLIES) - row.credits_used);
  return { pro: row.pro_until > new Date().toISOString(), proUntil: row.pro_until, credits };
}

/** The user's plan, from our copy. Asks the store again when a paid plan has lapsed or was last confirmed over a day ago. */
export async function accountOf(env: Env, user: string): Promise<Account> {
  if (!paymentsOn(env)) return { pro: true, proUntil: '', credits: 0 };
  const row = await env.DB.prepare(READ).bind(user).first<Row>();
  if (!row?.pro_until) return fromRow(env, row);

  const now = Date.now();
  const lapsed = row.pro_until <= new Date(now).toISOString() && row.checked_at < row.pro_until; // may have renewed
  const unconfirmed = row.checked_at < new Date(now - DAY_MS).toISOString(); // may have been refunded
  if (!lapsed && !unconfirmed) return fromRow(env, row);
  return syncAccount(env, user).catch(() => fromRow(env, row)); // store unreachable: go by what we know
}

/** Asks the store what the user owns and records it. Called after a purchase or a restore. */
export async function syncAccount(env: Env, user: string): Promise<Account> {
  if (!paymentsOn(env)) return accountOf(env, user);
  let response: Response;
  try {
    response = await fetch(`${env.REVENUECAT_BASE_URL}/subscribers/${encodeURIComponent(user)}`, {
      headers: { Authorization: `Bearer ${env.REVENUECAT_API_KEY}` },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    fail(502, "Couldn't check your purchases. Try again.");
  }
  if (!response.ok) {
    console.error(`Store error ${response.status}`);
    fail(502, "Couldn't check your purchases. Try again.");
  }
  const subscriber = ((await response.json().catch(() => null)) as { subscriber?: Subscriber } | null)?.subscriber ?? {};

  // The subscription, if any. An entitlement without an end date never expires.
  const entitlement = subscriber.entitlements?.[env.ENTITLEMENT];
  const subscribedUntil = entitlement ? (entitlement.expires_date ?? FOREVER) : '';
  // The most recent trip pass.
  const passes = (subscriber.non_subscriptions?.[env.TRIP_PASS_PRODUCT] ?? []).map((p) => Date.parse(p.purchase_date)).filter(Number.isFinite);
  const passUntil = passes.length ? new Date(Math.max(...passes) + Number(env.TRIP_PASS_DAYS) * DAY_MS).toISOString() : '';
  const proUntil = [subscribedUntil, passUntil].filter(Boolean).map((d) => new Date(d).toISOString()).sort().at(-1) ?? '';

  const topups = (subscriber.non_subscriptions?.[env.TOPUP_PRODUCT] ?? []).filter((p) => typeof p.id === 'string' && p.id).slice(0, 90);
  await env.DB.batch([
    env.DB.prepare(
      'insert into accounts (user_id, pro_until, checked_at) values (?, ?, ?) on conflict (user_id) do update set pro_until = excluded.pro_until, checked_at = excluded.checked_at',
    ).bind(user, proUntil, new Date().toISOString()),
    // A transaction already recorded (for anyone) is ignored, so a top-up is never counted twice.
    ...topups.map((p) => env.DB.prepare('insert or ignore into purchases (id, user_id) values (?, ?)').bind(p.id, user)),
  ]);
  return fromRow(env, await env.DB.prepare(READ).bind(user).first<Row>());
}

/**
 * Removes what we and the store hold about a user's purchases. Store transaction ids stay, detached,
 * so they can't be reused. Usage counters stay too, or deleting would be a way to reset one's limits;
 * they hold only the random id and are cleared on schedule.
 */
export async function forgetAccount(env: Env, user: string): Promise<void> {
  await env.DB.batch([
    env.DB.prepare('delete from accounts where user_id = ?').bind(user),
    env.DB.prepare("update purchases set user_id = '' where user_id = ?").bind(user),
  ]);
  if (!paymentsOn(env)) return;
  // Best effort: purchases themselves stay with the person's App Store account and can be restored.
  await fetch(`${env.REVENUECAT_BASE_URL}/subscribers/${encodeURIComponent(user)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${env.REVENUECAT_API_KEY}` },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => {});
}

type Subscriber = {
  entitlements?: Record<string, { expires_date: string | null } | undefined>;
  non_subscriptions?: Record<string, { id: string; purchase_date: string }[] | undefined>;
};
