import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { suggestPlan, toggleScene } from './itinerary.ts';

const root = new URL('../../../api/src/', import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(new URL(name, root), 'utf8'));
const languages = read('languages.json');
const scenes = readdirSync(new URL('packs/', root)).filter(f => f.endsWith('.json')).flatMap(f => read('packs/' + f).scenarios);

test('Japan itinerary gives Japanese, ordered activities, no private text', () => {
  const plan = suggestPlan('Tokyo • JR pass to Kyoto, ryokan, onsen, ramen, ramen. Ref ABC789', languages, scenes);
  assert.equal(plan.destinations[0].language.code, 'ja');
  assert.deepEqual(plan.ids, ['train_ticket','hotel','hot_springs','restaurant']);
  assert.deepEqual(suggestPlan('Shopping at a market in Tokyo', languages, scenes).ids, ['how_much']);
  assert.ok(!JSON.stringify(plan).includes('ABC789'));
});

test('multi-stop plans keep language choice open and allow changes', () => {
  const plan = suggestPlan('Japan and Costa Rica, renting a car, Airbnb and surfing lessons', languages, scenes);
  assert.equal(plan.destinations.length, 2);
  assert.deepEqual(plan.ids, ['car_rental','airbnb_host','surf_lesson']);
  assert.deepEqual(toggleScene(plan.ids, 'airbnb_host'), ['car_rental','surf_lesson']);
  assert.deepEqual(suggestPlan('ABC789', languages, scenes), {destinations:[],ids:[]});
});
