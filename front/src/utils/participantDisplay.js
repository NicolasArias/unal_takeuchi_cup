export function getContestLabel(stage, index) {
  const contestNumber = stage.id?.match(/^abc(\d+)$/i)?.[1];
  return contestNumber ? `ABC ${contestNumber}` : stage.name ?? `Ronda ${index + 1}`;
}

export function truncateProblemName(name, maxLength = 25) {
  const problemName = name ?? '';
  return problemName.length > maxLength
    ? `${problemName.slice(0, maxLength - 1).trimEnd()}…`
    : problemName;
}
