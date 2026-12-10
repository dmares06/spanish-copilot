import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hear, newEar, pauseFor, type Verdict } from './turnTaking.ts';

const STEP = 100;
const PAUSE = 1500;

/** Feeds a sequence of [level, milliseconds] stretches and returns the verdict after each reading. */
function listen(...stretches: [level: number, ms: number][]): Verdict[] {
  let ear = newEar();
  const verdicts: Verdict[] = [];
  for (const [level, ms] of stretches) {
    for (let t = 0; t < ms; t += STEP) {
      const result = hear(ear, level, STEP, PAUSE);
      ear = result.ear;
      verdicts.push(result.verdict);
    }
  }
  return verdicts;
}

test('a turn ends after speech followed by a full pause, not before', () => {
  const verdicts = listen([-55, 500], [-18, 1200], [-55, PAUSE]);
  assert.equal(verdicts.indexOf('finished'), verdicts.length - 1);
});

test('a pause in the middle of a sentence does not end the turn', () => {
  const verdicts = listen([-55, 300], [-18, 800], [-55, PAUSE - STEP], [-18, 800], [-55, PAUSE - STEP]);
  assert.ok(verdicts.every((v) => v === 'listening'));
});

test('gives up when nobody speaks, but never once they have started', () => {
  assert.equal(listen([-55, 8000]).at(-1), 'nobody');
  assert.ok(!listen([-55, 7000], [-18, 400], [-55, 1000]).includes('nobody'));
});

test('a cough or a bump is not a turn', () => {
  const verdicts = listen([-55, 500], [-10, 200], [-55, 7300]);
  assert.ok(!verdicts.includes('finished'));
  assert.equal(verdicts.at(-1), 'nobody');
});

test('works when the learner starts speaking at once, before the room has been heard', () => {
  assert.equal(listen([-15, 1000], [-48, PAUSE]).at(-1), 'finished');
});

test('in a noisy room, only a voice above the noise counts as speech', () => {
  assert.equal(listen([-32, 8000]).at(-1), 'nobody');
  assert.equal(listen([-32, 500], [-12, 1000], [-32, PAUSE]).at(-1), 'finished');
});

test('treats digital silence as quiet', () => {
  assert.equal(listen([-160, 500], [-30, 600], [-160, PAUSE]).at(-1), 'finished');
});

test('beginners get a longer pause than advanced learners', () => {
  assert.ok(pauseFor(0.8) > pauseFor(1));
  assert.equal(pauseFor(1), 1500);
});

test('a reading that is not a number is ignored', () => {
  const verdicts = listen([NaN, STEP], [-55, 300], [-18, 1200], [-55, PAUSE]);
  assert.equal(verdicts.indexOf('finished'), verdicts.length - 1);
});
