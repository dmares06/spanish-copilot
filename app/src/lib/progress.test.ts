import assert from 'node:assert/strict';
import { test } from 'node:test';

import { earnsDailyBonus, practiceWeek, bumpStreak, compareSpeech, currentStreak, dailyIndex, dayNumber, gradeCard, isDue, newCard, rankFor, reminderDates, starsFor, streakMessage, xpFor } from './progress.ts';

test('ranks', () => {
  assert.equal(rankFor(0).rank.name, 'Tourist');
  assert.equal(rankFor(99).rank.name, 'Tourist');
  assert.equal(rankFor(100).rank.name, 'Explorer');
  assert.equal(rankFor(200).progress, 0.5);
  assert.equal(rankFor(99_999).next, null);
});

test('stars', () => {
  assert.equal(starsFor(3, 3, 0), 3);
  assert.equal(starsFor(3, 3, 1), 3);
  assert.equal(starsFor(3, 3, 2), 2);
  assert.equal(starsFor(1, 3, 0), 1);
  assert.equal(starsFor(0, 3, 0), 0);
});

test('xp', () => {
  const base = { goalCount: 3, difficulty: 2, isDaily: false, isCustom: false };
  assert.equal(xpFor({ ...base, goalsDone: 3, hintsUsed: 0 }), 30 + 40 + 10);
  assert.equal(xpFor({ ...base, goalsDone: 3, hintsUsed: 2 }), 30 + 40);
  assert.equal(xpFor({ ...base, goalsDone: 1, hintsUsed: 0 }), 10);
  assert.equal(xpFor({ ...base, goalsDone: 3, hintsUsed: 0, isDaily: true }), 130);
  assert.equal(xpFor({ ...base, goalsDone: 0, goalCount: 0, hintsUsed: 1, isCustom: true }), 20);
});

test('streaks', () => {
  assert.deepEqual(bumpStreak({ count: 0, last: '' }, '2026-03-01'), { count: 1, last: '2026-03-01', recent: [dayNumber('2026-03-01')] });
  assert.deepEqual(bumpStreak({ count: 4, last: '2026-02-28' }, '2026-03-01'), { count: 5, last: '2026-03-01', recent: [4,3,2,1,0].map(i => dayNumber('2026-03-01') - i) });
  assert.deepEqual(bumpStreak({ count: 4, last: '2026-03-01' }, '2026-03-01'), { count: 4, last: '2026-03-01' });
  assert.deepEqual(bumpStreak({ count: 4, last: '2026-02-26' }, '2026-03-01'), { count: 1, last: '2026-03-01', recent: [6,5,4,3,0].map(i => dayNumber('2026-03-01') - i) });
  assert.equal(currentStreak({ count: 4, last: '2026-02-28' }, '2026-03-01'), 4);
  assert.equal(currentStreak({ count: 4, last: '2026-02-27' }, '2026-03-01'), 4);
  assert.equal(streakMessage({ count: 0, last: '' }, '2026-03-01').practicedToday, false);
  assert.match(streakMessage({ count: 0, last: '' }, '2026-03-01').message, /starts your streak/);
  assert.equal(streakMessage({ count: 4, last: '2026-02-28' }, '2026-03-01').message, 'Practice today to keep this 4-day streak.');
  assert.match(streakMessage({ count: 4, last: '2026-02-27' }, '2026-03-01').message, /rest day/);
  assert.match(streakMessage({ count: 1, last: '2026-03-01' }, '2026-03-01').message, /2-day streak/);
  assert.equal(dayNumber('2026-03-09') - dayNumber('2026-03-08'), 1); // across a DST change
});

test('daily scene is stable for a day and in range', () => {
  assert.equal(dailyIndex(241, '2026-03-01'), dailyIndex(241, '2026-03-01'));
  assert.ok(dailyIndex(241, '2026-03-02') < 241);
  assert.equal(dailyIndex(0), 0);
});

test('phrase review', () => {
  let card = newCard('2026-03-01');
  assert.ok(isDue(card, '2026-03-01'));
  card = gradeCard(card, true, '2026-03-01');
  assert.ok(!isDue(card, '2026-03-01') && isDue(card, '2026-03-02'));
  card = gradeCard(card, true, '2026-03-02');
  assert.equal(card.due - dayNumber('2026-03-02'), 2);
  card = gradeCard(card, false, '2026-03-04');
  assert.deepEqual(card, { box: 0, due: dayNumber('2026-03-05') });
  for (let i = 0; i < 20; i++) card = gradeCard(card, true, '2026-03-05');
  assert.equal(card.box, 5);
});

test('say-it check', () => {
  assert.equal(compareSpeech('¿Dónde está el baño?', 'donde esta el bano', false).score, 1);
  const partial = compareSpeech('Quiero un café con leche', 'quiero cafe leche', false);
  assert.equal(partial.score, 3 / 5);
  assert.deepEqual(partial.units.map((u) => u.heard), [true, false, true, false, true]);
  assert.equal(compareSpeech('ありがとう。', 'ありがと', true).score, 4 / 5);
  assert.deepEqual(compareSpeech('¡Hola, Ana!', 'hola', false).units.map((u) => u.unit), ['¡Hola,', 'Ana!']);
  assert.equal(compareSpeech('', 'anything', false).score, 0);
});

test('one earned rest day bridges a gap without counting it as practice', () => {
  const start = { count: 3, last: '2026-03-07' };
  const back = bumpStreak(start, '2026-03-09');
  assert.equal(back.restDay, '2026-03-08');
  assert.equal(back.count, 4);
  assert.deepEqual(practiceWeek(back, back.last).map(d => d.practiced), [false,false,true,true,true,false,true]);
  assert.equal(bumpStreak(back, back.last), back);
  assert.equal(bumpStreak(back, '2026-03-10').restDay, '2026-03-08');
  assert.equal(currentStreak(back, '2026-03-11'), 0);
  assert.equal(currentStreak({ ...start, count: 2 }, '2026-03-09'), 0);
  assert.equal(currentStreak(start, '2026-03-10'), 0);
});

test('opt-in reminders skip today and stop after five calendar days', () => {
  const dates = reminderDates(8, '2026-03-06', new Date(2026, 2, 6, 7));
  assert.deepEqual(dates.map(d => d.getDate()), [7, 8, 9, 10, 11]);
  assert.ok(dates.every(d => d.getHours() === 8));
  assert.equal(reminderDates(8, '2026-03-06', new Date(2026, 2, 11, 9)).length, 0);
});

test('daily credit requires all goals and only applies once on a planned scene', () => {
  const plan = ['train_ticket', 'hotel'];
  assert.equal(earnsDailyBonus('taxi', plan, '', 3, 3), false);
  assert.equal(earnsDailyBonus('hotel', plan, '', 1, 3), false);
  assert.equal(earnsDailyBonus('hotel', plan, '', 3, 3), true);
  assert.equal(earnsDailyBonus('hotel', plan, '2026-12-14', 3, 3, '2026-12-14'), false);
});

test('the path opens harder scenes after two easier ones in the category get two stars', async () => {
  const { scenesToUnlock, newlyUnlocked } = await import('./progress.ts');
  const all = [
    { id: 'a', category: 'food', difficulty: 1 },
    { id: 'b', category: 'food', difficulty: 1 },
    { id: 'c', category: 'food', difficulty: 1 },
    { id: 'd', category: 'food', difficulty: 2 },
    { id: 'e', category: 'food', difficulty: 3 },
    { id: 'x', category: 'travel', difficulty: 2 },
  ];
  const stars: Record<string, number> = { a: 2 };
  const starsOf = (id: string) => stars[id] ?? 0;
  assert.equal(scenesToUnlock(all[0], all, starsOf, 1, 0), 0); // at the learner's level
  assert.equal(scenesToUnlock(all[3], all, starsOf, 1, 0), 1);
  assert.equal(scenesToUnlock(all[4], all, starsOf, 1, 0), 1); // only one scene at difficulty 2
  assert.equal(scenesToUnlock(all[5], all, starsOf, 1, 0), 0); // no easier scene in its category
  assert.equal(scenesToUnlock(all[3], all, starsOf, 2, 0), 0); // intermediate learners start there
  assert.equal(scenesToUnlock(all[4], all, starsOf, 1, 300), 1); // Traveler opens intermediate only
  assert.equal(scenesToUnlock(all[4], all, starsOf, 1, 700), 0); // Regular opens advanced
  assert.deepEqual(newlyUnlocked(all[1], 3, all, starsOf, 1, 0, 50).map((s) => s.id), ['d']);
  assert.deepEqual(newlyUnlocked(all[1], 1, all, starsOf, 1, 0, 50), []);
});

test('twists open at Explorer for scenes with two stars, and pay a bonus', async () => {
  const { twistOpen, xpFor, XP } = await import('./progress.ts');
  assert.equal(twistOpen(99, 3), false);
  assert.equal(twistOpen(100, 1), false);
  assert.equal(twistOpen(100, 2), true);
  const base = { goalsDone: 3, goalCount: 3, difficulty: 1, hintsUsed: 1, isDaily: false, isCustom: false };
  assert.equal(xpFor({ ...base, twist: true }) - xpFor(base), XP.twist);
});

test('the skill log keeps the first conversations and compares them with the latest', async () => {
  const { appendLog, skillTrend, LOG_SIZE } = await import('./progress.ts');
  let log: ReturnType<typeof appendLog> = [];
  for (let i = 0; i < 40; i++) log = appendLog(log, { day: String(i), hints: i < 5 ? 4 : 0, goals: 3, total: 3, solo: i >= 5 });
  assert.equal(log.length, LOG_SIZE);
  assert.equal(log[0].day, '0');
  assert.equal(log[4].day, '4');
  assert.equal(log[5].day, '15');
  const trend = skillTrend(log);
  assert.equal(trend?.first.hints, 4);
  assert.equal(trend?.recent.hints, 0);
  assert.equal(skillTrend(log.slice(0, 3)), null);
});
