import assert from 'node:assert/strict';
import test from 'node:test';

import { dateInDays, daysUntil, TRIP_SCENE_IDS, tripReadiness } from './trip.ts';

test('daysUntil calculates future, today, past, and invalid dates', () => {
  const now = new Date(2026, 11, 11, 15, 30); // Dec 11, 2026
  assert.equal(daysUntil('2026-12-11', now), 0);
  assert.equal(daysUntil('2026-12-23', now), 12);
  assert.equal(daysUntil('2026-12-09', now), -2);
  assert.equal(daysUntil('not-a-date', now), null);
});

test('dateInDays formats YYYY-MM-DD offsets cleanly', () => {
  const now = new Date(2026, 11, 11);
  assert.equal(dateInDays(14, now), '2026-12-25');
  assert.equal(dateInDays(0, now), '2026-12-11');
});

test('tripReadiness tracks progress and next scene', () => {
  const empty = tripReadiness({}, 'ja');
  assert.equal(empty.done, 0);
  assert.equal(empty.total, TRIP_SCENE_IDS.length);
  assert.equal(empty.pct, 0);
  assert.equal(empty.nextId, 'say_hello');

  const partial = tripReadiness({ 'ja:say_hello': { stars: 2, plays: 1 }, 'ja:airport_checkin': { stars: 3, plays: 1 }, 'es:taxi': { stars: 3, plays: 1 } }, 'ja');
  assert.equal(partial.done, 2);
  assert.equal(partial.pct, 0.2);
  assert.equal(partial.nextId, 'taxi');
});
