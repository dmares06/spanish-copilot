import assert from 'node:assert/strict';
import { test } from 'node:test';

import { activeTrip, hydratePlaces, removePlace, upsertPlace, type SavedPlace } from './places.ts';

const costa: SavedPlace = { language: 'es', country: 'CR', level: 'intermediate', destination: 'Tamarindo', date: '2026-04-02' };

test('upsert keeps one row per language and country and puts the latest first', () => {
  const mexico: SavedPlace = { language: 'es', country: 'MX', level: 'beginner', destination: '', date: null };
  const updated = { ...costa, level: 'advanced' };
  assert.deepEqual(upsertPlace([costa], mexico).map((p) => p.country), ['MX', 'CR']);
  assert.deepEqual(upsertPlace([mexico, costa], updated).map((p) => p.level), ['advanced', 'beginner']);
  assert.equal(upsertPlace(Array.from({ length: 10 }, (_, i) => ({ ...mexico, country: String(i) })), costa).length, 8);
});

test('active trip follows the place date', () => {
  assert.equal(activeTrip({ ...costa, date: null }, 'Costa Rica'), null);
  assert.deepEqual(activeTrip({ ...costa, destination: '  ' }, 'Costa Rica'), {
    destination: 'Costa Rica',
    date: '2026-04-02',
    language: 'es',
    country: 'CR',
  });
});

test('hydrate keeps an existing trip as a place', () => {
  const places = hydratePlaces({
    language: 'es',
    country: 'CR',
    level: 'intermediate',
    trip: { destination: 'Tamarindo', date: '2026-04-02', language: 'es', country: 'MX' },
    places: [costa],
  });
  assert.deepEqual(places.map((p) => p.country), ['MX', 'CR']);
  assert.deepEqual(removePlace(places, { language: 'es', country: 'MX' }).map((p) => p.country), ['CR']);
});
