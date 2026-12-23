import assert from 'node:assert/strict';
import test from 'node:test';
import { getDivisionCategories } from './standings.js';

test('only returns divisions with at least three registered participants', () => {
  const rows = [
    { username: 'Alice', division: 1, woman: true },
    { username: 'Betty', division: 1, woman: false },
    { username: 'Carol', division: 1, woman: false },
    { username: 'Diana', division: 2, woman: true },
    { username: 'Evan', division: 2, woman: true },
  ];

  assert.deepEqual(
    getDivisionCategories(rows).map(({ id }) => id),
    ['division-1'],
  );
});

test('shows women rankings only when the women division reaches the minimum', () => {
  const rows = [
    { username: 'Alice', division: 1, woman: true },
    { username: 'Betty', division: 1, woman: true },
    { username: 'Carol', division: 1, woman: true },
    { username: 'Diana', division: 1, woman: false },
  ];

  assert.deepEqual(
    getDivisionCategories(rows).map(({ id }) => id),
    ['division-1', 'division-1-women'],
  );
});
