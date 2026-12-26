import {
  calculateUpsolvingBonus,
  calculateVideoBonus,
  OFFICIAL_VIDEO_BONUS_PERCENT,
  UPSOLVING_VIDEO_BONUS_PERCENT,
} from './upsolving.js';
import {
  getProjectedStageAwards,
  getStageImpact,
} from './participantStageRanking.js';

export {
  compareStageRank,
  getCupPointsByRank,
  getLastSolveTime,
} from './participantStageRanking.js';

const EXCLUDED_STAGES = new Set(['upcoming', 'unannounced']);
const UPSOLVE_ELIGIBLE_STAGE_STATUSES = new Set(['official', 'provisional']);

export function isCountedStage(stage) {
  return !EXCLUDED_STAGES.has(stage.status);
}

export function getStageDivision(stage, divisionId) {
  return stage.divisions?.find(division => division.id === divisionId);
}

export function getParticipant(rows, username) {
  const normalizedUsername = username.toLowerCase();
  return rows?.find(row => row.username.toLowerCase() === normalizedUsername);
}

function getDivisionRows(stages, divisionId) {
  return stages.map((stage, index) => ({
    stage,
    stageIndex: index,
    division: getStageDivision(stage, divisionId),
  }));
}

function isUpsolveEligibleStage(stage, currentTime) {
  const endTime = Date.parse(stage.endDate);
  return UPSOLVE_ELIGIBLE_STAGE_STATUSES.has(stage.status)
    && Number.isFinite(endTime)
    && endTime <= currentTime;
}

function sortLeaderboard(rows) {
  return rows.sort((left, right) => (
    right.totalCupPoints - left.totalCupPoints
    || left.username.toLowerCase().localeCompare(right.username.toLowerCase())
  ));
}

function getDivisionLeaderboard(stages, divisionId) {
  const totals = new Map();
  for (const { stage, division } of getDivisionRows(stages, divisionId)) {
    if (!division) continue;

    for (const participant of division.participants ?? []) {
      const key = participant.username.toLowerCase();
      const total = totals.get(key) ?? {
        username: participant.username,
        totalCupPoints: 0,
      };
      if (isCountedStage(stage)) {
        total.totalCupPoints += participant.cupPoints ?? 0;
      }
      totals.set(key, total);
    }
  }

  return sortLeaderboard([...totals.values()]);
}

function getProjectedOverallRank(
  detailedData,
  divisionId,
  username,
  changedStageIndex,
  projectedAwards,
) {
  const totals = new Map();
  for (const { stage, division, stageIndex } of getDivisionRows(
    detailedData.stages,
    divisionId
  )) {
    if (!division) continue;

    for (const participant of division.participants ?? []) {
      const key = participant.username.toLowerCase();
      const total = totals.get(key) ?? {
        username: participant.username,
        totalCupPoints: 0,
      };
      if (isCountedStage(stage)) {
        total.totalCupPoints += stageIndex === changedStageIndex
          ? projectedAwards.get(key) ?? 0
          : participant.cupPoints ?? 0;
      }
      totals.set(key, total);
    }
  }

  const ranking = sortLeaderboard([...totals.values()]);
  return {
    ranking,
    target: ranking.findIndex(
      participant => participant.username.toLowerCase() === username.toLowerCase()
    ) + 1,
  };
}

export function getParticipantDivisions(stages, username) {
  const normalizedUsername = username.toLowerCase();
  const divisions = new Map();

  for (const stage of stages) {
    for (const division of stage.divisions ?? []) {
      const participant = getParticipant(division.participants, normalizedUsername);
      if (participant) divisions.set(division.id, division.id);
    }
  }

  return [...divisions.values()].sort((left, right) => {
    const getOrder = id => {
      const match = id.match(/^division-(\d+)(-women)?$/);
      return match
        ? Number(match[1]) * 2 + (match[2] ? 1 : 0)
        : Number.MAX_SAFE_INTEGER;
    };
    return getOrder(left) - getOrder(right);
  });
}

export function getParticipantStats(detailedData, divisionId, username) {
  const stages = detailedData.stages;
  const ranking = getDivisionLeaderboard(stages, divisionId);
  const rankIndex = ranking.findIndex(
    participant => participant.username.toLowerCase() === username.toLowerCase()
  );
  const participant = ranking[rankIndex];
  if (!participant) return null;

  const stageRows = getDivisionRows(stages, divisionId);
  const solves = stageRows.flatMap(({ stage, stageIndex, division }) => {
    if (!isCountedStage(stage)) return [];
    const stageParticipant = getParticipant(division?.participants, username);
    return (stageParticipant?.solvedProblems ?? []).map(problem => ({
      ...problem,
      stage,
      stageIndex,
    }));
  });
  const rankPoints = stageRows.reduce((total, { stage, division }) => {
    if (!isCountedStage(stage)) return total;
    return total + (getParticipant(division?.participants, username)?.totalPoints ?? 0);
  }, 0);
  const bestAtcoderResult = stageRows.reduce((bestResult, { stage, division }) => {
    if (!isCountedStage(stage)) return bestResult;
    const atcoderRank = getParticipant(division?.participants, username)?.atcoderRank;
    return Number.isFinite(atcoderRank)
      && (!bestResult || atcoderRank < bestResult.rank)
      ? { rank: atcoderRank, stage }
      : bestResult;
  }, null);
  const profile = stageRows
    .map(({ division }) => getParticipant(division?.participants, username))
    .find(participant => participant?.fullName || participant?.Institution);
  return {
    currentRank: rankIndex + 1,
    totalParticipants: ranking.length,
    totalCupPoints: participant.totalCupPoints,
    rankPoints,
    bestAtcoderRank: bestAtcoderResult?.rank ?? null,
    bestAtcoderStandingsUrl: bestAtcoderResult?.stage.url
      ? `${bestAtcoderResult.stage.url.replace(/\/$/, '')}/standings?watching=${encodeURIComponent(username)}`
      : null,
    bestAtcoderContestLabel: bestAtcoderResult?.stage.name ?? null,
    solvedCount: solves.length,
    upsolvedCount: solves.filter(problem => problem.upsolved).length,
    solves,
    profile,
  };
}

export function getUpsolveOpportunities(
  detailedData,
  divisionId,
  username,
  currentTime = Date.now(),
) {
  if (!Number.isInteger(detailedData.upsolvingBonus) || detailedData.upsolvingBonus <= 0) {
    return [];
  }

  const cutoffTime = Date.parse(detailedData.upsolvingCutoff);
  if (Number.isFinite(cutoffTime) && currentTime > cutoffTime) return [];

  return getDivisionRows(detailedData.stages, divisionId)
    .flatMap(({ stage, stageIndex, division }) => {
      if (
        !isUpsolveEligibleStage(stage, currentTime)
        || !division
      ) {
        return [];
      }

      const participant = getParticipant(division.participants, username);
      if (!participant) return [];
      const solvedIds = new Set(
        (participant.solvedProblems ?? []).map(problem => problem.problemId)
      );

      return (stage.problems ?? [])
        .filter(problem => (
          !solvedIds.has(problem.id)
          && Number.isFinite(problem.officialScore)
          && problem.officialScore > 0
        ))
        .map(problem => {
          const bonusPoints = calculateUpsolvingBonus(
            problem.officialScore,
            detailedData.upsolvingBonus
          );
          const projectedStage = getProjectedStageAwards(
            detailedData,
            division,
            username,
            bonusPoints,
            currentTime
          );
          const projectedAwards = projectedStage.awards;
          const projectedLeaderboard = getProjectedOverallRank(
            detailedData,
            divisionId,
            username,
            stageIndex,
            projectedAwards
          );
          return {
            stage,
            stageIndex,
            problem,
            bonusPoints,
            projectedRank: projectedLeaderboard.target,
            ...getStageImpact(division, username, bonusPoints, projectedStage.ranking),
          };
        });
    });
}

export function isVideoSubmissionOpen(detailedData, currentTime = Date.now()) {
  const videoDeadline = Date.parse(detailedData.tournamentEndDate);
  return Number.isFinite(videoDeadline) && currentTime <= videoDeadline;
}

export function getVideoBonusOpportunities(
  detailedData,
  divisionId,
  username,
  currentTime = Date.now(),
) {
  if (!isVideoSubmissionOpen(detailedData, currentTime)) return [];

  const currentRanking = getDivisionLeaderboard(detailedData.stages, divisionId);
  const currentParticipantIndex = currentRanking.findIndex(
    row => row.username.toLowerCase() === username.toLowerCase()
  );
  if (currentParticipantIndex < 0) return [];

  return getDivisionRows(detailedData.stages, divisionId)
    .flatMap(({ stage, stageIndex, division }) => {
      if (!UPSOLVE_ELIGIBLE_STAGE_STATUSES.has(stage.status) || !division) return [];

      const participant = getParticipant(division.participants, username);
      if (!participant) return [];

      return (participant.solvedProblems ?? [])
        .filter(problem => (
          !(problem.videoBonus > 0)
          && Number.isFinite(problem.officialScore)
          && problem.officialScore > 0
        ))
        .map(problem => {
          const bonusPoints = calculateVideoBonus(problem.officialScore, problem.upsolved);
          const projectedStage = getProjectedStageAwards(
            detailedData,
            division,
            username,
            bonusPoints,
            currentTime
          );
          const projectedLeaderboard = getProjectedOverallRank(
            detailedData,
            divisionId,
            username,
            stageIndex,
            projectedStage.awards
          );
          return {
            stage,
            stageIndex,
            problem,
            bonusPercent: problem.upsolved
              ? UPSOLVING_VIDEO_BONUS_PERCENT
              : OFFICIAL_VIDEO_BONUS_PERCENT,
            bonusPoints,
            currentRank: currentParticipantIndex + 1,
            projectedRank: projectedLeaderboard.target,
            ...getStageImpact(division, username, bonusPoints, projectedStage.ranking),
          };
        });
    });
}

export function getPendingUpsolveCount(
  detailedData,
  divisionId,
  username,
  currentTime = Date.now(),
) {
  if (!Number.isInteger(detailedData.upsolvingBonus) || detailedData.upsolvingBonus <= 0) {
    return 0;
  }

  return getDivisionRows(detailedData.stages, divisionId).reduce(
    (total, { stage, division }) => {
      if (
        !isUpsolveEligibleStage(stage, currentTime)
        || !division
      ) {
        return total;
      }

      const participant = getParticipant(division.participants, username);
      if (!participant) return total;
      const solvedIds = new Set(
        (participant.solvedProblems ?? []).map(problem => problem.problemId)
      );
      return total + (stage.problems ?? []).filter(problem => (
        !solvedIds.has(problem.id)
        && Number.isFinite(problem.officialScore)
        && problem.officialScore > 0
      )).length;
    },
    0
  );
}

