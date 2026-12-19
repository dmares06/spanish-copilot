/**
 * The rules of the game: XP, ranks, stars, streaks, the daily scene, phrase review
 * scheduling and the "say it" check. Pure functions, no imports, so they are easy to test.
 */

export const XP = { goal: 10, finishPerDifficulty: 20, noHints: 10, daily: 50, custom: 20, review: 2, quiz: 2, twist: 30 } as const;

/** Each rank up to Regular opens something new to play. The ones after are titles to earn. */
export const RANKS = [
  { name: 'Tourist', emoji: '🧳', xp: 0, perk: '' },
  { name: 'Explorer', emoji: '🧭', xp: 100, perk: 'Twist challenges: replay a scene where something goes wrong' },
  { name: 'Traveler', emoji: '🎒', xp: 300, perk: 'Every intermediate situation opens' },
  { name: 'Regular', emoji: '☕', xp: 700, perk: 'Every advanced situation opens' },
  { name: 'Insider', emoji: '🗝️', xp: 1500, perk: '' },
  { name: 'Local', emoji: '🏡', xp: 3000, perk: '' },
  { name: 'Legend', emoji: '👑', xp: 6000, perk: '' },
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

export function xpFor(o: { goalsDone: number; goalCount: number; difficulty: number; hintsUsed: number; isDaily: boolean; isCustom: boolean; twist?: boolean }) {
  if (o.isCustom) return XP.custom + (o.hintsUsed === 0 ? XP.noHints : 0);
  const finished = o.goalsDone >= o.goalCount;
  return (
    o.goalsDone * XP.goal +
    (finished ? XP.finishPerDifficulty * o.difficulty : 0) +
    (finished && o.hintsUsed === 0 ? XP.noHints : 0) +
    (finished && o.isDaily ? XP.daily : 0) +
    (finished && o.twist ? XP.twist : 0)
  );
}

// ── The path: which situations are open ──────────────────────────────────────
/** Scenes with 2+ stars one step easier, in the same category, that open the next step. */
export const UNLOCK_AFTER = 2;

/** The hardest difficulty a rank opens everywhere: Traveler opens intermediate, Regular advanced. */
export function rankOpensDifficulty(xp: number): 1 | 2 | 3 {
  return xp >= RANKS[3].xp ? 3 : xp >= RANKS[2].xp ? 2 : 1;
}

type PathScene = { id: string; category: string; difficulty: number };

/**
 * How many more scenes one step easier, in the same category, need 2 stars before this one opens.
 * 0 means it is open. Scenes at or below the learner's level, or opened by their rank, are always open.
 */
export function scenesToUnlock(scene: PathScene, all: readonly PathScene[], starsOf: (id: string) => number, levelDifficulty: number, xp: number): number {
  if (scene.difficulty <= Math.max(levelDifficulty, rankOpensDifficulty(xp))) return 0;
  const below = all.filter((s) => s.category === scene.category && s.difficulty === scene.difficulty - 1);
  const earned = below.filter((s) => starsOf(s.id) >= 2).length;
  return Math.max(0, Math.min(UNLOCK_AFTER, below.length) - earned);
}

/** Scenes in `scene`'s category that a new star count for it opens. */
export function newlyUnlocked<S extends PathScene>(scene: PathScene, stars: number, all: readonly S[], starsOf: (id: string) => number, levelDifficulty: number, xp: number, xpAfter: number): S[] {
  const after = (id: string) => (id === scene.id ? Math.max(stars, starsOf(id)) : starsOf(id));
  return all.filter((s) =>
    s.category === scene.category && s.difficulty > scene.difficulty &&
    scenesToUnlock(s, all, starsOf, levelDifficulty, xp) > 0 && scenesToUnlock(s, all, after, levelDifficulty, xpAfter) === 0);
}

/** A twist (a complication mid-conversation) opens for a scene once it has 2 stars, from the Explorer rank on. */
export function twistOpen(xp: number, stars: number): boolean {
  return xp >= RANKS[1].xp && stars >= 2;
}

// ── Skill over time ──────────────────────────────────────────────────────────
/** One finished conversation, kept to show the learner how they are improving. */
export type LogEntry = { day: string; hints: number; goals: number; total: number; solo: boolean };
const LOG_FIRST = 5; // the first conversations are kept for good, as the baseline
export const LOG_SIZE = 30;

/** Adds a conversation, keeping the first few for good and a window of the most recent. */
export function appendLog(log: readonly LogEntry[], entry: LogEntry): LogEntry[] {
  const next = [...log, entry];
  if (next.length > LOG_SIZE) next.splice(LOG_FIRST, next.length - LOG_SIZE);
  return next;
}

/** First conversations against the latest ones: hints per conversation and goals met. Null until there are enough to compare. */
export function skillTrend(log: readonly LogEntry[]) {
  if (log.length < 4) return null;
  const size = Math.min(LOG_FIRST, Math.floor(log.length / 2));
  const summary = (part: readonly LogEntry[]) => {
    const total = part.reduce((n, e) => n + e.total, 0);
    return {
      hints: part.reduce((n, e) => n + e.hints, 0) / part.length,
      goals: total ? part.reduce((n, e) => n + Math.min(e.goals, e.total), 0) / total : 1,
    };
  };
  return { first: summary(log.slice(0, size)), recent: summary(log.slice(-size)), conversations: log.length };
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

export type Streak = { count: number; last: string; restDay?: string; recent?: number[] };

export function restAvailable(streak: Streak) {
  return streak.count >= 3 && !streak.restDay;
}

export function currentStreak(streak: Streak, today = dayKey()): number {
  if (!streak.last) return 0;
  const gap = dayNumber(today) - dayNumber(streak.last);
  return gap <= 1 || (gap === 2 && restAvailable(streak)) ? streak.count : 0;
}

// One automatic rest day per streak. Only actual practice days increase the count.
export function bumpStreak(streak: Streak, today = dayKey()): Streak {
  if (streak.last === today) return streak;
  const count = currentStreak(streak, today);
  const recent = practiceWeek(streak, today).filter(d => d.practiced).map(d => d.number);
  recent.push(dayNumber(today));
  if (!count) return { count: 1, last: today, recent };
  const next = { ...streak, count: count + 1, last: today, recent };
  if (dayNumber(today) - dayNumber(streak.last) === 2) {
    next.restDay = new Date((dayNumber(today) - 1) * 86400000).toISOString().slice(0, 10);
  }
  return next;
}

export function streakMessage(streak: Streak, today = dayKey()) {
  const count = currentStreak(streak, today);
  const practicedToday = streak.last === today;
  const protectedToday = count > 0 && dayNumber(today) - dayNumber(streak.last) === 2;
  let message = 'Practice a conversation or review a phrase. That starts your streak.';
  if (protectedToday) message = 'Yesterday is covered by your rest day. Practice today to pick up where you left off.';
  else if (practicedToday) message = count === 1 ? 'You practiced today. Come back tomorrow for a 2-day streak.'
    : count === 3 ? 'Three practice days! You earned a rest day.' : 'Today’s practice counts. Your progress is saved.';
  else if (count) message = 'Practice today to keep this ' + count + '-day streak.';
  else if (streak.last) message = 'Welcome back. Your trip progress is still here.';
  return { count, practicedToday, protectedToday, message };
}

export function reminderDates(hour: number, anchor: string, now = new Date()) {
  const [year, month, day] = anchor.split('-').map(Number);
  return Array.from({ length: 5 }, (_, i) => new Date(year, month - 1, day + i + 1, hour))
    .filter(date => date > now);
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

/** Only finished planned conversations earn the daily bonus. A retry can still earn it. */
export function earnsDailyBonus(id: string, plan: readonly string[] | undefined, last: string, met: number, total: number, today = dayKey()) {
  return last !== today && total > 0 && met === total && (!plan || plan.includes(id));
}

export function practiceWeek(streak: Streak, today = dayKey()) {
  const end = dayNumber(today);
  const practiced = new Set(streak.recent ?? []);
  // Backfill the known consecutive days for installations that predate practice history.
  if (!streak.recent && streak.last) {
    for (let i = 0; i < Math.min(7, streak.count); i++) practiced.add(dayNumber(streak.last) - i);
  }
  return Array.from({ length: 7 }, (_, i) => {
    const number = end - 6 + i;
    return { number, practiced: practiced.has(number), weekday: new Date(number * 86400000).getUTCDay() };
  });
}
