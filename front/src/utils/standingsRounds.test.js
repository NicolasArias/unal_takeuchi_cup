import assert from 'node:assert/strict';
import test from 'node:test';
import { getFeaturedRoundIndex } from './standingsRounds.js';

const now = Date.parse('2026-12-02T00:00:00Z');
const division = { id: 'division-1' };

const completedRound = {
  startDate: '2026-12-01T10:00:00Z',
  endDate: '2026-12-01T11:00:00Z',
  status: 'official',
  divisions: [division],
};

test('prefers the round currently in progress over completed rounds', () => {
  const runningRound = {
    startDate: '2026-12-02T00:00:00Z',
    endDate: '2026-12-02T01:00:00Z',
    status: 'provisional',
    divisions: [division],
  };

  assert.equal(
    getFeaturedRoundIndex([completedRound, runningRound], 'division-1', 1, now),
    1,
  );
});

test('prefers the latest completed round when a future round is available', () => {
  const upcomingRound = {
    startDate: '2026-12-10T10:00:00Z',
    endDate: '2026-12-10T11:00:00Z',
    status: 'upcoming',
    divisions: [division],
  };

  assert.equal(
    getFeaturedRoundIndex([completedRound, upcomingRound], 'division-1', -1, now),
    0,
  );
});

test('links to the next round when none are completed or in progress', () => {
  const upcomingRound = {
    startDate: '2026-12-10T10:00:00Z',
    endDate: '2026-12-10T11:00:00Z',
    status: 'upcoming',
    divisions: [division],
  };

  assert.equal(
    getFeaturedRoundIndex([upcomingRound], 'division-1', -1, now),
    0,
  );
});
