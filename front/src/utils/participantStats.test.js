import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getVideoBonusOpportunities,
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

test('upsolve impact uses ranking points and positions from the problem round', () => {
  const season = {
    upsolvingBonus: 25,
    upsolvingCutoff: null,
    cupPointsByRank: [25, 20, 15],
    stages: [
      {
        status: 'official',
        endDate: '2026-12-20T13:40:00Z',
        problems: [{ id: 'abc489_b', index: 'B', officialScore: 200 }],
        divisions: [{
          id: 'division-1',
          participants: [
            {
              username: 'Alice',
              atcoderRank: 2,
              totalPoints: 100,
              cupPoints: 20,
              solvedProblems: [{ problemId: 'abc489_a' }],
            },
            {
              username: 'Bob',
              atcoderRank: 1,
              totalPoints: 120,
              cupPoints: 25,
              solvedProblems: [],
            },
            {
              username: 'Carol',
              atcoderRank: 3,
              totalPoints: 80,
              cupPoints: 15,
              solvedProblems: [],
            },
          ],
        }],
      },
      {
        status: 'official',
        endDate: '2026-12-20T13:40:00Z',
        problems: [],
        divisions: [{
          id: 'division-1',
          participants: [
            { username: 'Alice', totalPoints: 2000, cupPoints: 25, solvedProblems: [] },
            { username: 'Bob', totalPoints: 10, cupPoints: 20, solvedProblems: [] },
            { username: 'Carol', totalPoints: 20, cupPoints: 15, solvedProblems: [] },
          ],
        }],
      },
    ],
  };

  const [opportunity] = getUpsolveOpportunities(
    season,
    'division-1',
    'Alice',
    currentTime,
  );

  assert.equal(opportunity.currentRoundRank, 2);
  assert.equal(opportunity.projectedRoundRank, 1);
  assert.equal(opportunity.currentRoundRankPoints, 100);
  assert.equal(opportunity.projectedRoundRankPoints, 150);
  assert.deepEqual(opportunity.neighborComparisons.map(neighbor => (
    [neighbor.username, neighbor.currentRoundRankPointsGap, neighbor.projectedRoundRankPointsGap]
  )), [
    ['Bob', -20, 30],
    ['Carol', 20, 70],
  ]);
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

test('video bonus impact compares ranking points within the problem round', () => {
  const season = {
    tournamentEndDate: '2027-02-14T23:59:00-05:00',
    cupPointsByRank: [25, 20],
    stages: [{
      status: 'official',
      problems: [],
      divisions: [{
        id: 'division-1',
        participants: [
          {
            username: 'Alice',
            atcoderRank: 2,
            totalPoints: 450,
            cupPoints: 20,
            solvedProblems: [
              {
                problemId: 'abc489_a',
                officialScore: 400,
                obtainedScore: 400,
                upsolved: false,
              },
              {
                problemId: 'abc489_b',
                officialScore: 200,
                obtainedScore: 50,
                upsolved: true,
              },
              {
                problemId: 'abc489_c',
                officialScore: 300,
                obtainedScore: 330,
                upsolved: false,
                videoBonus: 30,
              },
            ],
          },
          {
            username: 'Bob',
            atcoderRank: 1,
            totalPoints: 480,
            cupPoints: 25,
            solvedProblems: [],
          },
        ],
      }],
    }, {
      status: 'official',
      problems: [],
      divisions: [{
        id: 'division-1',
        participants: [
          { username: 'Alice', totalPoints: 2000, cupPoints: 0, solvedProblems: [] },
          { username: 'Bob', totalPoints: 10, cupPoints: 0, solvedProblems: [] },
        ],
      }],
    }],
  };

  const opportunities = getVideoBonusOpportunities(
    season,
    'division-1',
    'Alice',
    currentTime,
  );

  assert.deepEqual(
    opportunities.map(item => [item.problem.problemId, item.bonusPercent, item.bonusPoints]),
    [['abc489_a', 10, 40], ['abc489_b', 25, 50]],
  );
  assert.equal(opportunities[0].currentRank, 2);
  assert.equal(opportunities[0].projectedRank, 1);
  assert.equal(opportunities[0].currentRoundRank, 2);
  assert.equal(opportunities[0].projectedRoundRank, 1);
  assert.equal(opportunities[0].currentRoundRankPoints, 450);
  assert.equal(opportunities[0].projectedRoundRankPoints, 490);
  assert.deepEqual(
    opportunities[0].neighborComparisons.map(neighbor => (
      [neighbor.username, neighbor.currentRoundRankPointsGap, neighbor.projectedRoundRankPointsGap]
    )),
    [['Bob', -30, 10]],
  );
});

test('video bonus projections stop after the season video deadline', () => {
  const season = {
    tournamentEndDate: '2026-12-20T23:59:00-05:00',
    stages: [],
  };

  assert.deepEqual(
    getVideoBonusOpportunities(
      season,
      'division-1',
      'Alice',
      Date.parse('2026-12-22T00:00:00Z'),
    ),
    [],
  );
});

test('zero-percent seasons do not show upsolving opportunities', () => {
  const season = createSeason('official');
  season.upsolvingBonus = 0;

  assert.deepEqual(
    getUpsolveOpportunities(season, 'division-1', 'Alice', currentTime),
    [],
  );
});
