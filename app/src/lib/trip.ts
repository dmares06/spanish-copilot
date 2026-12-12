/** Trip Countdown pack: 10 essential real-life travel conversations, ordered like a real trip. */
export const TRIP_SCENE_IDS = [
  'say_hello',
  'airport_checkin',
  'taxi',
  'hotel',
  'cafe',
  'restaurant',
  'directions',
  'convenience',
  'pharmacy',
  'meeting',
] as const;

const DAY_MS = 86_400_000;

/** Days from today until `isoDate` (YYYY-MM-DD). Returns null if invalid. */
export function daysUntil(isoDate: string, now = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!m) return null;
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / DAY_MS);
}

/** ISO date string (YYYY-MM-DD) for `days` from today. */
export function dateInDays(days: number, now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** How ready the learner is for their trip based on completed Trip Pack scenes. */
export function tripReadiness(
  scenes: Record<string, { stars: number; plays: number }>,
  language: string,
  ids: readonly string[] = TRIP_SCENE_IDS,
): { done: number; total: number; pct: number; nextId: string | null } {
  let done = 0;
  let nextId: string | null = null;
  for (const id of ids) {
    const rec = scenes[`${language}:${id}`];
    if (rec && rec.plays > 0) done++;
    else if (!nextId) nextId = id;
  }
  const total = ids.length;
  return { done, total, pct: total ? done / total : 0, nextId };
}
