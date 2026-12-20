import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateUpsolvingBonus } from './upsolving.js';

test('upsolving bonus uses the configured percent and rounds to nearest integer', () => {
  assert.equal(calculateUpsolvingBonus(450, 25), 113);
  assert.equal(calculateUpsolvingBonus(200, 25), 50);
});
