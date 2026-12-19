/**
 * Badges and the weekly goal: small rewards for real accomplishments.
 * Pure functions, no imports from the app, so they are easy to test.
 */

/** What the learner has done so far, counted from what is saved on the device. */
export type Facts = {
  bestStreak: number; // the longest run of practice days
  conversations: number; // conversations finished
  solo: number; // situations where every goal was met with no hints
  twists: number; // twist challenges cleared
  phrases: number; // phrases saved
  categoryDone: boolean; // every scene in some category played
  tripDone: boolean; // every scene of the trip plan ready
  weekDone: boolean; // this week's goal reached
};

export type Badge = { id: string; emoji: string; name: string; how: string; earned: (f: Facts) => boolean };

const streak = (days: number, emoji: string, name: string): Badge => ({
  id: `streak_${days}`, emoji, name, how: `Practice ${days} days in a row`, earned: (f) => f.bestStreak >= days,
});

/** In the order they are shown. Ids are saved on the device: never rename one. */
export const BADGES: readonly Badge[] = [
  { id: 'first_chat', emoji: '💬', name: 'First words', how: 'Finish your first conversation', earned: (f) => f.conversations >= 1 },
  { id: 'solo_1', emoji: '🎯', name: 'On my own', how: 'Finish a scene with no hints', earned: (f) => f.solo >= 1 },
  streak(3, '🔥', 'Warming up'),
  { id: 'week', emoji: '📅', name: 'Good week', how: 'Reach your weekly goal', earned: (f) => f.weekDone },
  streak(7, '🗓️', 'One full week'),
  { id: 'chats_10', emoji: '🗣️', name: 'Chatterbox', how: 'Finish 10 conversations', earned: (f) => f.conversations >= 10 },
  { id: 'phrases_10', emoji: '⭐', name: 'Collector', how: 'Save 10 phrases', earned: (f) => f.phrases >= 10 },
  { id: 'twist_1', emoji: '🌀', name: 'Plot twist', how: 'Clear a twist challenge', earned: (f) => f.twists >= 1 },
  streak(14, '⚡', 'Two weeks'),
  { id: 'solo_10', emoji: '🧗', name: 'Self-reliant', how: 'Handle 10 situations on your own', earned: (f) => f.solo >= 10 },
  { id: 'category', emoji: '🗺️', name: 'Local expert', how: 'Play every scene in a category', earned: (f) => f.categoryDone },
  { id: 'trip', emoji: '✈️', name: 'Ready to go', how: 'Get your whole trip plan ready', earned: (f) => f.tripDone },
  streak(30, '🏅', 'One month'),
  { id: 'chats_50', emoji: '🎙️', name: 'Smooth talker', how: 'Finish 50 conversations', earned: (f) => f.conversations >= 50 },
  streak(100, '👑', 'Hundred days'),
];

/** Ids of the badges these facts earn that the learner does not have yet. */
export function newBadges(facts: Facts, have: Readonly<Record<string, string>>): string[] {
  return BADGES.filter((b) => !have[b.id] && b.earned(facts)).map((b) => b.id);
}

// ── Weekly goal ──────────────────────────────────────────────────────────────
/** Conversations to finish in a week (Monday to Sunday). Gentler than a daily streak. */
export const WEEKLY_GOAL = 3;

const dayNumber = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
};

/** Conversations finished this week, from the days they were finished on (YYYY-MM-DD). */
export function weekProgress(days: readonly string[], today: string) {
  const now = dayNumber(today);
  const monday = now - ((new Date(now * 86_400_000).getUTCDay() + 6) % 7);
  const done = days.filter((day) => dayNumber(day) >= monday && dayNumber(day) <= now).length;
  return { done, goal: WEEKLY_GOAL, met: done >= WEEKLY_GOAL };
}

/** Something to celebrate, as queued on the device: a badge id, or `rank:<name>`. */
export const rankCheer = (name: string) => `rank:${name}`;
