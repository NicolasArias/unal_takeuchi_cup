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
