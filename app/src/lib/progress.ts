/**
 * The rules of the game: XP, ranks, stars, streaks, the daily scene, phrase review
 * scheduling and the "say it" check. Pure functions, no imports, so they are easy to test.
 */

export const XP = { goal: 10, finishPerDifficulty: 20, noHints: 10, daily: 50, custom: 20, review: 2, quiz: 2 } as const;

export const RANKS = [
  { name: 'Tourist', emoji: '🧳', xp: 0 },
  { name: 'Explorer', emoji: '🧭', xp: 100 },
  { name: 'Traveler', emoji: '🎒', xp: 300 },
  { name: 'Regular', emoji: '☕', xp: 700 },
  { name: 'Insider', emoji: '🗝️', xp: 1500 },
  { name: 'Local', emoji: '🏡', xp: 3000 },
  { name: 'Legend', emoji: '👑', xp: 6000 },
] as const;

/** The learner's rank, the next one (if any) and progress toward it from 0 to 1. */
export function rankFor(xp: number) {
  let index = 0;
  while (index + 1 < RANKS.length && xp >= RANKS[index + 1].xp) index++;
  const rank = RANKS[index];
  const next = RANKS[index + 1] ?? null;
  return { rank, next, progress: next ? (xp - rank.xp) / (next.xp - rank.xp) : 1 };
}

/** 3 stars: every goal with at most one hint. 2: every goal. 1: some goals. */
export function starsFor(goalsDone: number, goalCount: number, hintsUsed: number): 0 | 1 | 2 | 3 {
  if (goalCount === 0) return hintsUsed <= 1 ? 3 : 2; // custom scenes have no checklist
  if (goalsDone >= goalCount) return hintsUsed <= 1 ? 3 : 2;
  return goalsDone > 0 ? 1 : 0;
}

export function xpFor(o: { goalsDone: number; goalCount: number; difficulty: number; hintsUsed: number; isDaily: boolean; isCustom: boolean }) {
  if (o.isCustom) return XP.custom + (o.hintsUsed === 0 ? XP.noHints : 0);
  const finished = o.goalsDone >= o.goalCount;
  return (
    o.goalsDone * XP.goal +
    (finished ? XP.finishPerDifficulty * o.difficulty : 0) +
    (finished && o.hintsUsed === 0 ? XP.noHints : 0) +
    (finished && o.isDaily ? XP.daily : 0)
  );
}

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Whole days since 1970 for a YYYY-MM-DD key (UTC arithmetic, so DST never skips a day). */
export function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

export type Streak = { count: number; last: string };

/** The streak after practicing today. */
export function bumpStreak(streak: Streak, today = dayKey()): Streak {
  if (streak.last === today) return streak;
  const consecutive = streak.last !== '' && dayNumber(today) - dayNumber(streak.last) === 1;
  return { count: consecutive ? streak.count + 1 : 1, last: today };
}

/** The streak to show: zero once a full day has been missed. */
export function currentStreak(streak: Streak, today = dayKey()): number {
  return streak.last !== '' && dayNumber(today) - dayNumber(streak.last) <= 1 ? streak.count : 0;
}

/** The streak count plus a plain explanation of what to do next. */
export function streakMessage(streak: Streak, today = dayKey()): { count: number; practicedToday: boolean; message: string } {
  const count = currentStreak(streak, today);
  const practicedToday = streak.last === today;
  if (practicedToday) {
    return {
      count,
      practicedToday,
      message: count === 1 ? 'You practiced today. Come back tomorrow and this becomes a 2-day streak.' : `You practiced today. ${count} days in a row.`,
    };
  }
  if (count > 0) return { count, practicedToday, message: `Practice today to keep this ${count}-day streak.` };
  if (streak.last) return { count, practicedToday, message: 'A day was missed, so this streak is back at zero. Practice today to start again.' };
  return { count, practicedToday, message: 'Practice a conversation or review a saved phrase. That starts your streak.' };
}

/** Picks the same scene for everyone on a given day. */
export function dailyIndex(count: number, today = dayKey()): number {
  let hash = 0;
  for (const ch of today) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return count ? hash % count : 0;
}

// ── Phrase review (Leitner boxes) ────────────────────────────────────────────
const INTERVAL_DAYS = [1, 2, 4, 8, 16, 32];

export type Card = { box: number; due: number }; // due is a day number

export function newCard(today = dayKey()): Card {
  return { box: 0, due: dayNumber(today) };
}

/** Knew it: move up a box and wait longer. Missed it: back to the start, see it again tomorrow. */
export function gradeCard(card: Card, knewIt: boolean, today = dayKey()): Card {
  const box = knewIt ? Math.min(card.box + 1, INTERVAL_DAYS.length - 1) : 0;
  return { box, due: dayNumber(today) + (knewIt ? INTERVAL_DAYS[card.box] : 1) };
}

export function isDue(card: Card, today = dayKey()): boolean {
  return card.due <= dayNumber(today);
}

// ── "Say it" check ───────────────────────────────────────────────────────────
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '') // accents: speech recognition is inconsistent about them
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Compares what speech recognition heard with the phrase the learner was trying to say.
 * Returns the target split into units (words, or characters for scripts written without spaces),
 * each marked as heard or not, plus the share that was heard. Punctuation is shown but not scored.
 */
export function compareSpeech(target: string, heard: string, byCharacter: boolean) {
  const split = (s: string) => (byCharacter ? [...s] : s.split(/\s+/)).filter(Boolean);
  const remaining = split(heard).map(normalize).filter(Boolean);
  const units = split(target).map((unit) => {
    const key = normalize(unit);
    const at = remaining.indexOf(key);
    if (at !== -1) remaining.splice(at, 1);
    return { unit, scored: key !== '', heard: key === '' || at !== -1 };
  });
  const scored = units.filter((u) => u.scored);
  return { units, score: scored.length ? scored.filter((u) => u.heard).length / scored.length : 0 };
}
