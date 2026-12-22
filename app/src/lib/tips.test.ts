import assert from 'node:assert/strict';
import { test } from 'node:test';

import { passedTips, tipFor, tripOfferText } from './tips.ts';

test('shows one tip per moment, in order, and never one already seen', () => {
  assert.equal(tipFor(0, [], true)?.id, 'mic');
  assert.equal(tipFor(1, [], true)?.id, 'replay');
  assert.equal(tipFor(2, [], true)?.id, 'hints');
  assert.equal(tipFor(3, [], true), null);
  assert.equal(tipFor(0, ['mic'], true), null);
  assert.equal(tipFor(1, ['mic'], true)?.id, 'replay');
});

test('words the microphone tip for how the microphone works', () => {
  assert.match(tipFor(0, [], true)!.text, /listens after each line/);
  assert.match(tipFor(0, [], false)!.text, /Tap the microphone/);
});

test('counts tips the conversation moved past as shown', () => {
  assert.deepEqual(passedTips(0, []), []);
  assert.deepEqual(passedTips(2, []), ['mic', 'replay']);
  assert.deepEqual(passedTips(2, ['mic']), ['replay']);
  assert.deepEqual(passedTips(9, ['mic', 'replay', 'hints']), []);
});

test('only says the pass covers a trip that starts within its 30 days', () => {
  assert.match(tripOfferText(12), /Your trip is in 12 days\. The trip pass covers you until you go/);
  assert.match(tripOfferText(1), /in 1 day\./);
  for (const days of [null, 0, -3, 45]) assert.match(tripOfferText(days), /^Practice as much as you like/);
  assert.match(tripOfferText(45), /Pay once, no subscription/);
});
