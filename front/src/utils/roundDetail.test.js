import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getParticipantPointTotals,
  getSolvedProblemCount,
} from './roundDetail.js';

test('counts accepted problems against the displayed problem list', () => {
  const problems = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
    .map(index => ({ id: `abc123_${index.toLowerCase()}` }));
  const participant = {
    solvedProblems: ['A', 'C', 'G'].map(index => ({
      problemId: `abc123_${index.toLowerCase()}`,
    })),
  };

  assert.equal(getSolvedProblemCount(participant, problems), 3);
});

test('returns zero for participants with no accepted problems', () => {
  assert.equal(
    getSolvedProblemCount({ solvedProblems: [] }, [{ id: 'abc123_a' }]),
    0,
  );
});

test('includes official and upsolved video bonuses in UPS points', () => {
  const totals = getParticipantPointTotals({
    solvedProblems: [
      { obtainedScore: 440, upsolved: false, videoBonus: 40 },
      { obtainedScore: 150, upsolved: true, videoBonus: 50 },
    ],
  });

  assert.deepEqual(totals, {
    officialPoints: 400,
    upsolvingPoints: 190,
    videoPoints: 90,
  });
});
