export function getLastSolveTime(participant) {
  return (participant.solvedProblems ?? []).reduce((latest, problem) => {
    const submissionTime = Date.parse(problem.submissionDate);
    return Number.isFinite(submissionTime) && submissionTime > latest
      ? submissionTime
      : latest;
  }, Number.NEGATIVE_INFINITY);
}

export function compareStageRank(left, right) {
  return right.totalPoints - left.totalPoints
    || (left.atcoderRank ?? Number.POSITIVE_INFINITY)
      - (right.atcoderRank ?? Number.POSITIVE_INFINITY)
    || (
      Number.isFinite(left.atcoderRank)
        ? 0
        : left.lastSolveTime - right.lastSolveTime
    )
    || left.username.toLowerCase().localeCompare(right.username.toLowerCase());
}

export function getCupPointsByRank(detailedData, division, participantCount) {
  if (Array.isArray(detailedData.cupPointsByRank)) {
    return detailedData.cupPointsByRank;
  }

  return division.participants
    .slice(0, participantCount)
    .map(participant => participant.cupPoints ?? 0);
}

export function getStageRanking(division, username, bonusPoints = 0, solveTime) {
  return (division.participants ?? [])
    .map(participant => {
      const isTarget = participant.username.toLowerCase() === username.toLowerCase();
      return {
        username: participant.username,
        atcoderRank: participant.atcoderRank,
        totalPoints: (participant.totalPoints ?? 0) + (isTarget ? bonusPoints : 0),
        lastSolveTime: isTarget && solveTime !== undefined
          ? solveTime
          : getLastSolveTime(participant),
        active: Number.isFinite(participant.atcoderRank)
          || (participant.totalPoints ?? 0) > 0
          || (isTarget && bonusPoints > 0),
      };
    })
    .filter(participant => participant.active)
    .sort(compareStageRank);
}

export function getProjectedStageAwards(
  detailedData,
  division,
  username,
  bonusPoints,
  solveTime,
) {
  const ranking = getStageRanking(division, username, bonusPoints, solveTime);
  const pointsByRank = getCupPointsByRank(
    detailedData,
    division,
    ranking.length
  );

  return {
    ranking,
    awards: new Map(ranking.map((participant, index) => (
      [participant.username.toLowerCase(), pointsByRank[index] ?? 0]
    ))),
  };
}

export function getStageImpact(division, username, bonusPoints, projectedRanking) {
  const currentRanking = getStageRanking(division, username);
  const currentRankIndex = currentRanking.findIndex(
    participant => participant.username.toLowerCase() === username.toLowerCase()
  );
  const currentRoundRankPoints = currentRankIndex < 0
    ? 0
    : currentRanking[currentRankIndex].totalPoints;
  const neighborComparisons = (currentRankIndex < 0 ? [] : [-1, 1])
    .map(offset => ({
      participant: currentRanking[currentRankIndex + offset],
      relativePosition: offset < 0 ? 'above' : 'below',
    }))
    .filter(item => item.participant)
    .map(({ participant, relativePosition }) => ({
      username: participant.username,
      relativePosition,
      currentRoundRankPointsGap: currentRoundRankPoints - participant.totalPoints,
      projectedRoundRankPointsGap: currentRoundRankPoints + bonusPoints - participant.totalPoints,
    }));

  return {
    currentRoundRank: currentRankIndex < 0 ? null : currentRankIndex + 1,
    projectedRoundRank: projectedRanking.findIndex(
      participant => participant.username.toLowerCase() === username.toLowerCase()
    ) + 1,
    currentRoundRankPoints,
    projectedRoundRankPoints: currentRoundRankPoints + bonusPoints,
    neighborComparisons,
  };
}
