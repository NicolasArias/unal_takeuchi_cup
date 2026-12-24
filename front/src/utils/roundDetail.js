export function getProblemCell(participant, problem) {
  return participant.solvedProblems?.find(solved => (
    solved.problemId === problem.id
  ));
}

export function getSolvedProblemCount(participant, problems) {
  return problems.reduce(
    (count, problem) => count + (getProblemCell(participant, problem) ? 1 : 0),
    0
  );
}

export function getParticipantPointTotals(participant) {
  const solvedProblems = participant.solvedProblems ?? [];
  const videoPoints = solvedProblems.reduce(
    (total, problem) => total + (problem.videoBonus ?? 0),
    0
  );
  const basePoints = problem => problem.obtainedScore - (problem.videoBonus ?? 0);

  return {
    officialPoints: solvedProblems
      .filter(problem => !problem.upsolved)
      .reduce((total, problem) => total + basePoints(problem), 0),
    upsolvingPoints: solvedProblems
      .filter(problem => problem.upsolved)
      .reduce((total, problem) => total + basePoints(problem), videoPoints),
    videoPoints,
  };
}

export function formatElapsedTime(startDate, submissionDate) {
  if (!startDate || !submissionDate) return null;

  const elapsedSeconds = Math.floor(
    (Date.parse(submissionDate) - Date.parse(startDate)) / 1000
  );
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) return null;

  const days = Math.floor(elapsedSeconds / 86_400);
  const hours = Math.floor((elapsedSeconds % 86_400) / 3_600);
  const minutes = Math.floor((elapsedSeconds % 3_600) / 60);
  const seconds = elapsedSeconds % 60;
  const parts = [];

  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (parts.length === 0) parts.push(`${seconds}s`);

  return parts.join(' ');
}
