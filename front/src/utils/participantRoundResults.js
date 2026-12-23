import {
  getParticipant,
  getStageDivision,
  isCountedStage,
} from './participantStats.js';

export function getParticipantRoundResults(detailedData, divisionId, username) {
  let cumulativeCupPoints = 0;
  let cumulativeRankPoints = 0;

  return detailedData.stages.flatMap((stage, stageIndex) => {
    if (!isCountedStage(stage)) return [];

    const division = getStageDivision(stage, divisionId);
    const participant = getParticipant(division?.participants, username);
    if (!participant) return [];

    const position = division.participants.findIndex(row => (
      row.username.toLowerCase() === username.toLowerCase()
    )) + 1;
    const cupPoints = participant.cupPoints ?? 0;
    const rankPoints = participant.totalPoints ?? 0;
    cumulativeCupPoints += cupPoints;
    cumulativeRankPoints += rankPoints;

    return [{
      stage,
      stageIndex,
      position,
      cupPoints,
      cumulativeCupPoints,
      cumulativeRankPoints,
    }];
  });
}
