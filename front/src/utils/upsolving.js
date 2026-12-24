export const OFFICIAL_VIDEO_BONUS_PERCENT = 10;
export const UPSOLVING_VIDEO_BONUS_PERCENT = 25;

export function calculateUpsolvingBonus(problemScore, bonusPercent) {
  return Math.floor((problemScore * bonusPercent + 50) / 100);
}

export function calculateVideoBonus(problemScore, upsolved) {
  const bonusPercent = upsolved
    ? UPSOLVING_VIDEO_BONUS_PERCENT
    : OFFICIAL_VIDEO_BONUS_PERCENT;
  return calculateUpsolvingBonus(problemScore, bonusPercent);
}
