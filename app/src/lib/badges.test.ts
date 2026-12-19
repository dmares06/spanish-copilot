import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BADGES, newBadges, weekProgress, type Facts } from './badges.ts';

const NOTHING: Facts = { bestStreak: 0, conversations: 0, solo: 0, twists: 0, phrases: 0, categoryDone: false, tripDone: false, weekDone: false };

test('a new learner has no badges', () => {
  assert.deepEqual(newBadges(NOTHING, {}), []);
});

test('badges are earned once, in display order', () => {
  const facts = { ...NOTHING, conversations: 10, bestStreak: 7, solo: 1 };
  assert.deepEqual(newBadges(facts, {}), ['first_chat', 'solo_1', 'streak_3', 'streak_7', 'chats_10']);
  assert.deepEqual(newBadges(facts, { first_chat: '2026-01-01', streak_3: '2026-01-03' }), ['solo_1', 'streak_7', 'chats_10']);
});

test('a longer streak earns every shorter streak badge too', () => {
  const earned = newBadges({ ...NOTHING, bestStreak: 100 }, {});
  assert.deepEqual(earned, ['streak_3', 'streak_7', 'streak_14', 'streak_30', 'streak_100']);
});

test('badge ids are unique', () => {
  assert.equal(new Set(BADGES.map((b) => b.id)).size, BADGES.length);
});

test('the week runs Monday to Sunday', () => {
  // 2026-12-16 is a Wednesday; the week began on Monday the 14th.
  const days = ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-16'];
  assert.deepEqual(weekProgress(days, '2026-12-16'), { done: 4, goal: 3, met: true });
  assert.deepEqual(weekProgress(days, '2026-12-14'), { done: 1, goal: 3, met: false });
  // On a Sunday the week still includes the Monday before; the next Monday starts from zero.
  assert.equal(weekProgress(days, '2026-12-20').done, 4);
  assert.equal(weekProgress(days, '2026-12-21').done, 0);
});
