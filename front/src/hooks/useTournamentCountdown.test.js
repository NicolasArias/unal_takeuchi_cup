import assert from 'node:assert/strict';
import test from 'node:test';
import { getScheduleStatus } from './useTournamentCountdown.js';

const season = {
  seasonSlug: 'Season_Test',
  tournamentEndDate: '2027-02-14T23:59:00-05:00',
  stages: [],
};

test('registration stays open in every phase until the tournament ends', () => {
  const statusCases = [
    {
      now: Date.parse('2027-02-10T11:30:00-05:00'),
      stages: [{
        startDate: '2027-02-10T11:00:00-05:00',
        endDate: '2027-02-10T12:00:00-05:00',
        status: 'official',
      }],
      expectedPhase: 'running',
    },
    {
      now: Date.parse('2027-02-10T12:00:00-05:00'),
      stages: [
        {
          startDate: '2027-02-09T11:00:00-05:00',
          endDate: '2027-02-09T12:00:00-05:00',
          status: 'official',
        },
        {
          startDate: '2027-02-10T14:00:00-05:00',
          endDate: '2027-02-10T15:00:00-05:00',
          status: 'upcoming',
        },
      ],
      expectedPhase: 'upcoming',
    },
    {
      now: Date.parse('2027-02-10T12:00:00-05:00'),
      stages: [{ status: 'unannounced' }],
      expectedPhase: 'unannounced',
    },
    {
      now: Date.parse('2027-02-10T12:00:00-05:00'),
      stages: [],
      expectedPhase: 'upsolving',
    },
  ];

  for (const { now, stages, expectedPhase } of statusCases) {
    const status = getScheduleStatus({ ...season, stages }, now);

    assert.equal(status.phase, expectedPhase);
    assert.equal(status.registrationOpen, true);
  }
});

test('registration closes when the tournament end time is reached', () => {
  const status = getScheduleStatus(
    season,
    Date.parse('2027-02-15T00:00:00-05:00'),
  );

  assert.equal(status.phase, 'ended');
  assert.equal(status.registrationOpen, false);
});

test('registration uses the configured season end date', () => {
  const status = getScheduleStatus(
    { ...season, tournamentEndDate: '2027-01-01T00:00:00Z' },
    Date.parse('2027-01-01T00:00:00Z'),
  );

  assert.equal(status.phase, 'ended');
  assert.equal(status.registrationOpen, false);
});
