import test from 'node:test';
import assert from 'node:assert/strict';
import { recognized, repeatedMiss, wordsOf } from './pronunciation.ts';

test('coach suggests a known word only on repeated close attempts', () => {
  const targets = ['boleto', 'estación'];
  assert.equal(repeatedMiss(['boleto'], targets), undefined);
  assert.equal(repeatedMiss(['un bolto', 'bolto'], targets), 'boleto');
  assert.equal(repeatedMiss(['bolto', 'boleto'], targets), undefined);
  assert.equal(repeatedMiss(['casa', 'casa'], targets), undefined);
});
test('recognition ignores punctuation and case, not different words or accent marks', () => {
  assert.ok(recognized('estación','¡Estación!'));
  assert.ok(!recognized('sí','si'));
  assert.ok(!recognized('hola','otra hola'));
  assert.ok(recognized('東京','東京。'));
  assert.deepEqual(wordsOf('¿Dónde está?'), ['Dónde','está']);
});
