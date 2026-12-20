import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getPendingUpsolveCount,
  getUpsolveOpportunities,
} from './participantStats.js';

const currentTime = Date.parse('2026-12-20T14:40:00Z');

function createSeason(status) {
  return {
    upsolvingBonus: 25,
    upsolvingCutoff: null,
    cupPointsByRank: [25],
    stages: [{
      status,
      endDate: '2026-12-20T13:40:00Z',
      problems: [
        { id: 'abc489_a', index: 'A', officialScore: 100 },
        { id: 'abc489_b', index: 'B', officialScore: 200 },
      ],
      divisions: [{
        id: 'division-1',
        participants: [{
          username: 'Alice',
          atcoderRank: 1,
          totalPoints: 100,
          cupPoints: 25,
          solvedProblems: [{ problemId: 'abc489_a' }],
        }],
      }],
    }],
  };
}

test('provisional completed rounds show unsolved problems for upsolving', () => {
  const season = createSeason('provisional');

  const opportunities = getUpsolveOpportunities(
    season,
    'division-1',
    'Alice',
    currentTime,
  );

  assert.deepEqual(opportunities.map(item => item.problem.id), ['abc489_b']);
  assert.equal(opportunities[0].bonusPoints, 50);
  assert.equal(getPendingUpsolveCount(season, 'division-1', 'Alice', currentTime), 1);
});

test('provisional rounds do not show upsolving before their end time', () => {
  const season = createSeason('provisional');
  const beforeEnd = Date.parse('2026-12-20T13:39:59Z');

  assert.deepEqual(
    getUpsolveOpportunities(season, 'division-1', 'Alice', beforeEnd),
    [],
  );
  assert.equal(getPendingUpsolveCount(season, 'division-1', 'Alice', beforeEnd), 0);
});

test('seasons without an upsolving bonus do not show opportunities', () => {
  const season = createSeason('official');
  delete season.upsolvingBonus;

  assert.deepEqual(
    getUpsolveOpportunities(season, 'division-1', 'Alice', currentTime),
    [],
  );
  assert.equal(getPendingUpsolveCount(season, 'division-1', 'Alice', currentTime), 0);
});

test('zero-percent seasons do not show upsolving opportunities', () => {
  const season = createSeason('official');
  season.upsolvingBonus = 0;

  assert.deepEqual(
    getUpsolveOpportunities(season, 'division-1', 'Alice', currentTime),
    [],
  );
});
