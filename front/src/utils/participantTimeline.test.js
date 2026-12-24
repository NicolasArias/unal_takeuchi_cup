import assert from 'node:assert/strict';
import test from 'node:test';
import { getParticipantTimeline } from './participantTimeline.js';

test('video bonuses create a separate timeline event and move the ranking series', () => {
  const detailedData = {
    generatedAt: '2026-12-24T12:00:00Z',
    cupPointsByRank: [25, 20],
    stages: [{
      id: 'abc489',
      name: 'ABC 489',
      status: 'official',
      startDate: '2026-12-20T12:00:00Z',
      endDate: '2026-12-20T13:40:00Z',
      divisions: [{
        id: 'division-1',
        participants: [
          {
            username: 'Alice',
            atcoderRank: 1,
            totalPoints: 440,
            cupPoints: 25,
            solvedProblems: [{
              problemId: 'abc489_d',
              name: 'Delta',
              officialScore: 400,
              obtainedScore: 440,
              upsolved: false,
              submissionDate: '2026-12-20T12:30:00Z',
              videoBonus: 40,
              videoBonusSubmissionDate: '2026-12-23T21:18:04-05:00',
            }],
          },
          {
            username: 'Bob',
            atcoderRank: 2,
            totalPoints: 420,
            cupPoints: 20,
            solvedProblems: [{
              problemId: 'abc489_c',
              name: 'Charlie',
              officialScore: 420,
              obtainedScore: 420,
              upsolved: false,
              submissionDate: '2026-12-20T12:31:00Z',
            }],
          },
        ],
      }],
    }],
  };

  const timeline = getParticipantTimeline(detailedData, 'division-1', 'Alice');
  const videoEvent = timeline.find(point => point.type === 'video');

  assert.deepEqual(timeline.map(point => point.type), ['start', 'settle', 'video']);
  assert.equal(videoEvent.timestamp, Date.parse('2026-12-23T21:18:04-05:00'));
  assert.equal(videoEvent.rankPoints, 440);
  assert.equal(videoEvent.deltaRankPoints, 40);
  assert.equal(videoEvent.cupPoints, 25);
  assert.equal(videoEvent.deltaCupPoints, 5);
  assert.match(videoEvent.label, /video de D/);
});

test('upsolving and its video bonus appear as separate ranking changes', () => {
  const detailedData = {
    generatedAt: '2026-12-24T12:00:00Z',
    cupPointsByRank: [25, 20],
    stages: [{
      id: 'abc489',
      name: 'ABC 489',
      status: 'official',
      startDate: '2026-12-20T12:00:00Z',
      endDate: '2026-12-20T13:40:00Z',
      divisions: [{
        id: 'division-1',
        participants: [
          {
            username: 'Alice',
            atcoderRank: 2,
            totalPoints: 200,
            cupPoints: 25,
            solvedProblems: [{
              problemId: 'abc489_e',
              name: 'Echo',
              officialScore: 400,
              obtainedScore: 200,
              upsolved: true,
              submissionDate: '2026-12-21T10:00:00Z',
              videoBonus: 100,
              videoBonusSubmissionDate: '2026-12-22T10:00:00Z',
            }],
          },
          {
            username: 'Bob',
            atcoderRank: 1,
            totalPoints: 100,
            cupPoints: 20,
            solvedProblems: [{
              problemId: 'abc489_d',
              name: 'Delta',
              officialScore: 100,
              obtainedScore: 100,
              upsolved: false,
              submissionDate: '2026-12-20T13:00:00Z',
            }],
          },
        ],
      }],
    }],
  };

  const timeline = getParticipantTimeline(detailedData, 'division-1', 'Alice');
  const resolutionEvent = timeline.find(point => point.type === 'upsolve');
  const videoEvent = timeline.find(point => point.type === 'video');

  assert.equal(resolutionEvent.deltaRankPoints, 100);
  assert.equal(videoEvent.deltaRankPoints, 100);
  assert.equal(videoEvent.timestamp, Date.parse('2026-12-22T10:00:00Z'));
});
