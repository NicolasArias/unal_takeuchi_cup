export function calculateUpsolvingBonus(problemScore, bonusPercent) {
  return Math.floor((problemScore * bonusPercent + 50) / 100);
}
