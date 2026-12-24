import {
  compareStageRank,
  getCupPointsByRank,
  getLastSolveTime,
  getStageDivision,
  isCountedStage,
} from './participantStats.js';

function createStageState(stage, division) {
  return {
    stage,
    rows: division.participants ?? [],
    scores: new Map(),
    awards: new Map(),
    lastSolveTimes: new Map(),
  };
}

function getVideoBonusPoints(participant) {
  return (participant.solvedProblems ?? []).reduce(
    (total, problem) => total + (problem.videoBonus ?? 0),
    0
  );
}

function getVideoEventTime(problem, stage) {
  const submittedAt = Date.parse(problem.videoBonusSubmissionDate);
  if (!Number.isFinite(submittedAt)) return null;

  const solutionTime = Date.parse(problem.submissionDate);
  const contestEndTime = Date.parse(stage.endDate);
  return Math.max(
    submittedAt,
    Number.isFinite(solutionTime) ? solutionTime : Number.NEGATIVE_INFINITY,
    Number.isFinite(contestEndTime) ? contestEndTime : Number.NEGATIVE_INFINITY
  );
}

function updateStageAwards(state, pointsByRank) {
  const ranked = state.rows
    .map(participant => {
      const key = participant.username.toLowerCase();
      const totalPoints = state.scores.get(key) ?? 0;
      const lastSolveTime = state.lastSolveTimes.get(key) ?? Number.NEGATIVE_INFINITY;
      return {
        username: participant.username,
        atcoderRank: participant.atcoderRank,
        totalPoints,
        lastSolveTime,
        active: Number.isFinite(participant.atcoderRank) || totalPoints > 0,
      };
    })
    .filter(participant => participant.active)
    .sort(compareStageRank);

  state.awards = new Map(ranked.map((participant, index) => (
    [participant.username.toLowerCase(), pointsByRank[index] ?? 0]
  )));
}

function getTimelineTotals(stageStates, username) {
  let cupPoints = 0;
  let rankPoints = 0;
  const key = username.toLowerCase();
  for (const state of stageStates.values()) {
    cupPoints += state.awards.get(key) ?? 0;
    rankPoints += state.scores.get(key) ?? 0;
  }
  return { cupPoints, rankPoints };
}

function getEvents(detailedData, divisionId) {
  const events = [];
  const stageStates = new Map();
  const generatedAt = Date.parse(detailedData.generatedAt);
  const snapshotTime = Number.isFinite(generatedAt) ? generatedAt : Date.now();

  detailedData.stages.forEach((stage, stageIndex) => {
    if (!isCountedStage(stage)) return;
    const division = getStageDivision(stage, divisionId);
    if (!division) return;

    stageStates.set(stageIndex, createStageState(stage, division));
    if (stage.status === 'official') {
      const endTime = Date.parse(stage.endDate);
      if (!Number.isFinite(endTime)) return;
      events.push({ type: 'settle', time: endTime, stageIndex });

      for (const participant of division.participants ?? []) {
        for (const problem of participant.solvedProblems ?? []) {
          const submissionTime = Date.parse(problem.submissionDate);
          if (problem.upsolved && Number.isFinite(submissionTime)) {
            events.push({
              type: 'upsolve',
              time: submissionTime,
              stageIndex,
              username: participant.username,
              points: problem.obtainedScore - (problem.videoBonus ?? 0),
              problemName: problem.name,
              problemId: problem.problemId,
            });
          }

          const videoTime = getVideoEventTime(problem, stage);
          if (problem.videoBonus > 0 && videoTime !== null) {
            events.push({
              type: 'video',
              time: videoTime,
              stageIndex,
              username: participant.username,
              points: problem.videoBonus,
              problemName: problem.name,
              problemId: problem.problemId,
            });
          }
        }
      }
    } else if (stage.status === 'provisional') {
      events.push({ type: 'snapshot', time: snapshotTime, stageIndex });
      for (const participant of division.participants ?? []) {
        for (const problem of participant.solvedProblems ?? []) {
          if (!(problem.videoBonus > 0)) continue;
          events.push({
            type: 'video',
            time: snapshotTime,
            stageIndex,
            username: participant.username,
            points: problem.videoBonus,
            problemName: problem.name,
            problemId: problem.problemId,
          });
        }
      }
    }
  });

  const eventPriority = { settle: 0, upsolve: 1, snapshot: 2, video: 3 };
  events.sort((left, right) => (
    left.time - right.time
    || eventPriority[left.type] - eventPriority[right.type]
  ));
  return { events, stageStates };
}

function getProblemLetter(problemId, fallback) {
  return problemId?.split('_').at(-1)?.toUpperCase() ?? fallback;
}

function applyTimelineEvent(event, state, detailedData) {
  const pointsByRank = getCupPointsByRank(
    detailedData,
    { participants: state.rows },
    state.rows.length
  );

  if (event.type === 'settle') {
    for (const participant of state.rows) {
      const key = participant.username.toLowerCase();
      const officialProblems = (participant.solvedProblems ?? [])
        .filter(problem => !problem.upsolved);
      state.scores.set(
        key,
        officialProblems.reduce(
          (total, problem) => (
            total + problem.obtainedScore - (problem.videoBonus ?? 0)
          ),
          0
        )
      );
      state.lastSolveTimes.set(
        key,
        Math.max(
          Number.NEGATIVE_INFINITY,
          ...officialProblems
            .map(problem => Date.parse(problem.submissionDate))
            .filter(Number.isFinite)
        )
      );
    }
    updateStageAwards(state, pointsByRank);
    return `${state.stage.name}: ronda finalizada`;
  }

  if (event.type === 'upsolve') {
    const key = event.username.toLowerCase();
    state.scores.set(key, (state.scores.get(key) ?? 0) + event.points);
    state.lastSolveTimes.set(key, event.time);
    updateStageAwards(state, pointsByRank);
    return `${event.username} resolvió ${getProblemLetter(event.problemId, event.problemName)} por upsolving`;
  }

  if (event.type === 'video') {
    const key = event.username.toLowerCase();
    state.scores.set(key, (state.scores.get(key) ?? 0) + event.points);
    updateStageAwards(state, pointsByRank);
    return (
      `${event.username} obtuvo +${event.points} puntos por el video de `
      + getProblemLetter(event.problemId, event.problemName)
    );
  }

  for (const participant of state.rows) {
    const key = participant.username.toLowerCase();
    state.scores.set(
      key,
      (participant.totalPoints ?? 0) - getVideoBonusPoints(participant)
    );
    state.lastSolveTimes.set(key, getLastSolveTime(participant));
  }
  updateStageAwards(state, pointsByRank);
  return `${state.stage.name}: datos provisionales actualizados`;
}

export function getParticipantTimeline(detailedData, divisionId, username) {
  const { events, stageStates } = getEvents(detailedData, divisionId);
  if (events.length === 0) return [];

  const firstStartTime = Math.min(
    ...[...stageStates.values()]
      .map(state => Date.parse(state.stage.startDate))
      .filter(Number.isFinite)
  );
  const initialTime = Number.isFinite(firstStartTime)
    ? firstStartTime
    : events[0].time;
  const timeline = [{
    timestamp: initialTime,
    label: 'Inicio',
    type: 'start',
    cupPoints: 0,
    rankPoints: 0,
    deltaCupPoints: 0,
    deltaRankPoints: 0,
  }];
  let previousTotals = { cupPoints: 0, rankPoints: 0 };
  for (const event of events) {
    const state = stageStates.get(event.stageIndex);
    const label = applyTimelineEvent(event, state, detailedData);
    const totals = getTimelineTotals(stageStates, username);
    if (
      totals.cupPoints === previousTotals.cupPoints
      && totals.rankPoints === previousTotals.rankPoints
    ) {
      continue;
    }

    timeline.push({
      timestamp: event.time,
      label,
      type: event.type,
      ...totals,
      deltaCupPoints: totals.cupPoints - previousTotals.cupPoints,
      deltaRankPoints: totals.rankPoints - previousTotals.rankPoints,
    });
    previousTotals = totals;
  }

  return timeline;
}
