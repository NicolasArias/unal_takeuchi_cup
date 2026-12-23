import assert from 'node:assert/strict';
import test from 'node:test';
import { getParticipantRoundResults } from './participantRoundResults.js';

const participant = (username, totalPoints, cupPoints) => ({
  username,
  totalPoints,
  cupPoints,
});

test('round results preserve round rank and calculate cumulative points', () => {
  const detailedData = {
    stages: [
      {
        id: 'abc489',
        status: 'official',
        divisions: [{
          id: 'division-1',
          participants: [
            participant('Bob', 200, 25),
            participant('Alice', 100, 20),
          ],
        }],
      },
      {
        id: 'abc490',
        status: 'provisional',
        divisions: [{
          id: 'division-1',
          participants: [
            participant('Alice', 150, 25),
            participant('Bob', 100, 20),
          ],
        }],
      },
      {
        id: 'abc491',
        status: 'upcoming',
        divisions: [{
          id: 'division-1',
          participants: [participant('Alice', 0, 0)],
        }],
      },
    ],
  };

  const results = getParticipantRoundResults(detailedData, 'division-1', 'Alice');

  assert.deepEqual(results.map((result) => ({
    stageIndex: result.stageIndex,
    position: result.position,
    cupPoints: result.cupPoints,
    cumulativeCupPoints: result.cumulativeCupPoints,
    cumulativeRankPoints: result.cumulativeRankPoints,
  })), [
    {
      stageIndex: 0,
      position: 2,
      cupPoints: 20,
      cumulativeCupPoints: 20,
      cumulativeRankPoints: 100,
    },
    {
      stageIndex: 1,
      position: 1,
      cupPoints: 25,
      cumulativeCupPoints: 45,
      cumulativeRankPoints: 250,
    },
  ]);
});
