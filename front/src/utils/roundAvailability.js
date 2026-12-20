export function getAvailableNextRoundIndex(stages = [], now = Date.now()) {
  const nextRoundIndex = stages.findIndex(stage => {
    const startTime = Date.parse(stage.startDate);
    return Number.isFinite(startTime) && startTime > now;
  });
  if (nextRoundIndex < 0) return -1;

  const nextRound = stages[nextRoundIndex];
  const previousRound = stages[nextRoundIndex - 1];
  const previousEndTime = previousRound
    ? Date.parse(previousRound.endDate)
    : Number.NaN;
  const previousRoundFinished = nextRoundIndex === 0
    || (Number.isFinite(previousEndTime) && previousEndTime <= now);

  return previousRoundFinished && nextRound.status !== 'unannounced'
    ? nextRoundIndex
    : -1;
}
