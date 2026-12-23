import useDetailedSeason from './useDetailedSeason';
import useSeasonStandings from './useSeasonStandings';

export default function useCurrentUpsolvingBonus() {
  const {
    seasons,
    isLoading: standingsLoading,
    error: standingsError,
  } = useSeasonStandings();
  const seasonSlug = seasons[0]?.replaceAll(' ', '_');
  const {
    detailedData,
    isLoading: detailedLoading,
    error: detailedError,
  } = useDetailedSeason(seasonSlug);

  return {
    upsolvingBonus: detailedData?.upsolvingBonus,
    divisionEligibility: detailedData?.divisionEligibility,
    isLoading: standingsLoading || detailedLoading,
    error: standingsError ?? detailedError,
  };
}
