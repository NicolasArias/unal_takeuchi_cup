import assert from 'node:assert/strict';
import test from 'node:test';
import {
  completeSelectionWithPin,
  isPinnedParticipant,
  parsePinnedParticipants,
  togglePinnedParticipant,
} from './pinnedParticipants.js';

test('parses an empty pin store and validates stored records', () => {
  assert.deepEqual(parsePinnedParticipants(null), {});
  assert.deepEqual(
    parsePinnedParticipants('{"Season_2026":{"username":"Coder","divisionId":"division-1"}}'),
    { Season_2026: { username: 'Coder', divisionId: 'division-1' } },
  );
  assert.throws(() => parsePinnedParticipants('{"Season_2026":{"username":"Coder"}}'));
});

test('stores one participant and division per season without changing other seasons', () => {
  const initialPins = {
    Season_2025: { username: 'OtherCoder', divisionId: 'division-2' },
    Season_2026: { username: 'Coder', divisionId: 'division-1' },
  };

  assert.deepEqual(
    togglePinnedParticipant(initialPins, 'Season_2026', 'NewCoder', 'division-2'),
    {
      Season_2025: { username: 'OtherCoder', divisionId: 'division-2' },
      Season_2026: { username: 'NewCoder', divisionId: 'division-2' },
    },
  );
});

test('toggling the same participant and division removes the season pin', () => {
  assert.deepEqual(
    togglePinnedParticipant(
      { Season_2026: { username: 'Coder', divisionId: 'division-1' } },
      'Season_2026',
      'coder',
      'division-1',
    ),
    {},
  );
});

test('changing a pinned participant division replaces the previous division', () => {
  assert.deepEqual(
    togglePinnedParticipant(
      { Season_2026: { username: 'Coder', divisionId: 'division-1' } },
      'Season_2026',
      'Coder',
      'division-2',
    ),
    { Season_2026: { username: 'Coder', divisionId: 'division-2' } },
  );
});

test('matches pinned usernames case-insensitively and respects the division', () => {
  const pin = { username: 'Coder', divisionId: 'division-1' };

  assert.equal(isPinnedParticipant(pin, 'coder', 'division-1'), true);
  assert.equal(isPinnedParticipant(pin, 'coder', 'division-2'), false);
  assert.equal(isPinnedParticipant({ username: null }, 'coder', 'division-1'), false);
});

test('completes a matching username-only query with the pinned division', () => {
  assert.deepEqual(
    completeSelectionWithPin(
      { username: 'Coder', divisionId: 'division-1' },
      {
        username: 'coder',
        divisionId: null,
        hasUsernameQuery: true,
        hasDivisionQuery: false,
      },
    ),
    {
      username: 'coder',
      divisionId: 'division-1',
      completedFromPin: true,
    },
  );
});

test('completes a matching division-only query with the pinned username', () => {
  assert.deepEqual(
    completeSelectionWithPin(
      { username: 'Coder', divisionId: 'division-1' },
      {
        username: null,
        divisionId: 'division-1',
        hasUsernameQuery: false,
        hasDivisionQuery: true,
      },
    ),
    {
      username: 'Coder',
      divisionId: 'division-1',
      completedFromPin: true,
    },
  );
});

test('does not complete incompatible or fully specified queries', () => {
  const pin = { username: 'Coder', divisionId: 'division-1' };

  assert.equal(completeSelectionWithPin(pin, {
    username: 'Other',
    divisionId: null,
    hasUsernameQuery: true,
    hasDivisionQuery: false,
  }).divisionId, null);
  assert.equal(completeSelectionWithPin(pin, {
    username: null,
    divisionId: 'division-2',
    hasUsernameQuery: false,
    hasDivisionQuery: true,
  }).username, null);
  assert.deepEqual(
    completeSelectionWithPin(pin, {
      username: 'Other',
      divisionId: 'division-2',
      hasUsernameQuery: true,
      hasDivisionQuery: true,
    }),
    {
      username: 'Other',
      divisionId: 'division-2',
      completedFromPin: false,
    },
  );
});
