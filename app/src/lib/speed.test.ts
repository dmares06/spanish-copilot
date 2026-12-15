import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rates, speedFor, speeds } from './speed.ts';

test('saved speed overrides level defaults in both directions', () => {
  assert.equal(speedFor(undefined, 0.8), 'Slow');
  assert.equal(speedFor(undefined, 0.92), 'Medium');
  assert.equal(speedFor('Fast', 0.8), 'Fast');
  assert.equal(speedFor('Slow', 1), 'Slow');
});

test('rates increase and stay within the voice service limits', () => {
  assert.deepEqual(speeds.map(speed => rates[speed]), [0.75, 1, 1.15]);
  assert.ok(rates.Slow >= 0.7 && rates.Fast <= 1.2);
});
