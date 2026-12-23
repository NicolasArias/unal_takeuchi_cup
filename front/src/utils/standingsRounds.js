import { getAvailableNextRoundIndex } from './roundAvailability';

export function getStageCupPoints(row, stageIndex, detailedStages, divisionId) {
  const summaryScore = row.stages?.[stageIndex];
  if (summaryScore !== undefined) return summaryScore;

  const detailedParticipant = detailedStages?.[stageIndex]?.divisions
    ?.find(division => division.id === divisionId)
    ?.participants?.find(participant => (
      participant.username.toLowerCase() === row.username.toLowerCase()
    ));

  return detailedParticipant?.cupPoints ?? 0;
}

export function getRoundDetailPath(
  stageIndex,
  username,
  detailedStages,
  seasonSlug,
  divisionId,
) {
  const stage = detailedStages?.[stageIndex];
  if (
    !seasonSlug
    || !divisionId
    || !stage?.divisions?.some(division => division.id === divisionId)
  ) {
    return null;
  }

  const query = `category=${encodeURIComponent(divisionId)}${
    username ? `&username=${encodeURIComponent(username)}` : ''
  }`;
  return `/${encodeURIComponent(seasonSlug)}/rounds/${stageIndex + 1}?${query}`;
}

export function getFeaturedRoundIndex(
  stages = [],
  divisionId,
  activeRoundIndex = -1,
  now = Date.now(),
) {
  if (!divisionId) return -1;
  const hasDivision = index => stages[index]?.divisions
    ?.some(division => division.id === divisionId);

  if (
    Number.isInteger(activeRoundIndex)
    && activeRoundIndex >= 0
    && hasDivision(activeRoundIndex)
  ) {
    return activeRoundIndex;
  }

  for (let index = stages.length - 1; index >= 0; index -= 1) {
    const stage = stages[index];
    const endTime = Date.parse(stage.endDate);
    if (
      ['official', 'provisional'].includes(stage.status)
      && Number.isFinite(endTime)
      && endTime <= now
      && hasDivision(index)
    ) {
      return index;
    }
  }

  const nextRoundIndex = getAvailableNextRoundIndex(stages, now);
  return nextRoundIndex >= 0 && hasDivision(nextRoundIndex)
    ? nextRoundIndex
    : -1;
}
