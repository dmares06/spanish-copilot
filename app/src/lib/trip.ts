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
  if (Number.isNaN(target.getTime()) || target.getMonth() !== Number(m[2]) - 1 || target.getFullYear() !== Number(m[1])) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / DAY_MS);
}

/** ISO date string (YYYY-MM-DD) for `days` from today. */
export function dateInDays(days: number, now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function tripPace(days: number | null, remaining: number): string {
  if (!remaining) return 'All goals met. Revisit any scene to keep practicing.';
  if (days === null) return 'Set a departure date for a practice schedule.';
  if (days <= 0) return 'Pick a scene to rehearse before you need it.';
  if (remaining === 1) return 'One conversation left before takeoff.';
  const interval = Math.floor(days / remaining);
  if (interval > 1) return 'Aim for one scene every ' + interval + ' days.';
  const count = Math.ceil(remaining / days);
  return count === 1 ? 'Aim for one scene a day.' : 'Aim for ' + count + ' scenes a day.';
}

export type Attempt = { focus?: number; stars: number; plays: number; independent?: boolean };

export function practiceStatus(record?: Attempt) {
  if (!record?.plays) return 'Not practiced';
  if (record.independent) return 'Ready';
  return record.stars >= 2 ? 'Almost ready' : 'Learning';
}

// Older trips lack a record of assistance, so retain their original completion metric.
export function tripReadiness(
  scenes: Record<string, Attempt>,
  language: string,
  ids: readonly string[] = TRIP_SCENE_IDS,
) {
  const record = (id: string) => scenes[language + ':' + id];
  const unfinished = ids.filter((id) => {
    const rec = record(id);
    return !(rec?.independent ?? ((rec?.stars ?? 0) >= 2));
  });
  const total = ids.length;
  const done = total - unfinished.length;
  // Revisit partial attempts, but offer a fresh scene after repeated misses.
  const priority = (id: string) => {
    // A specific missed goal gets one extra focused retry before switching activities.
    if (record(id)?.focus !== undefined && record(id).plays < 3) return -1;
    const plays = record(id)?.plays ?? 0;
    return plays === 0 ? 1 : plays === 1 ? 0 : plays;
  };
  const nextId = unfinished.sort((a, b) => priority(a) - priority(b))[0] ?? null;
  const retry = !!nextId && !!record(nextId)?.plays;
  return { done, total, pct: total ? done / total : 0, nextId, retry };
}
