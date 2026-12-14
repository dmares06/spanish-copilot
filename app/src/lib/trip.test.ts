import assert from 'node:assert/strict';
import test from 'node:test';

import { dateInDays, daysUntil, TRIP_SCENE_IDS, tripPace, tripReadiness } from './trip.ts';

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

test('a missed scene comes back for practice without blocking new scenes', () => {
  const scenes = { 'es:hotel': { stars: 1, plays: 1 } };
  const ids = ['taxi', 'hotel'];
  const plan = tripReadiness(scenes, 'es', ids);
  assert.equal(plan.done, 0);
  assert.equal(plan.nextId, 'hotel');
  assert.equal(plan.retry, true);
  const stalled = { 'es:taxi': { stars: 0, plays: 2 } };
  assert.equal(tripReadiness(stalled, 'es', ids).nextId, 'hotel');
  scenes['es:hotel'] = { stars: 0, plays: 3 };
  assert.equal(tripReadiness(scenes, 'es', ids).nextId, 'taxi');
  assert.equal(tripReadiness(scenes, 'es', ['hotel']).done, 0);
  scenes['es:hotel'].stars = 2;
  assert.equal(tripReadiness(scenes, 'es', ['hotel']).nextId, null);
});

test('a missed goal earns a focused retry before rotating to new scenes', () => {
  const hotel = { plays: 2, stars: 1, focus: 0 };
  const next = () => tripReadiness({ 'plan:hotel': hotel }, 'plan', ['taxi', 'hotel']).nextId;
  assert.equal(next(), 'hotel');
  hotel.plays++;
  assert.equal(next(), 'taxi');
});

test('pace adapts to progress and departure', () => {
  assert.equal(daysUntil('2026-02-29'), null);
  assert.match(tripPace(7, 10), /2 scenes a day/);
  assert.match(tripPace(7, 7), /one scene a day/);
  assert.match(tripPace(30, 10), /every 3 days/);
  assert.match(tripPace(0, 4), /rehearse/);
  assert.match(tripPace(0, 0), /All goals met/);
});

test('assisted completion stays in rotation and progress belongs to one trip', () => {
  const scenes = { 'trip-a:hotel': { stars: 3, plays: 1, independent: false } };
  assert.equal(tripReadiness(scenes, 'trip-a', ['hotel']).done, 0);
  scenes['trip-a:hotel'].independent = true;
  assert.equal(tripReadiness(scenes, 'trip-a', ['hotel']).done, 1);
  assert.equal(tripReadiness(scenes, 'trip-b', ['hotel']).done, 0);
});
