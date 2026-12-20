import './ParticipantStats.css';
import './ParticipantStatsTables.css';
import './ParticipantStatsMobile.css';
import { Navigate, useParams } from 'react-router-dom';
import BasicParticipantStats from './BasicParticipantStats';
import DetailedParticipantStats from './DetailedParticipantStats';
import useDetailedSeason from '../hooks/useDetailedSeason';
import useSeasonStandings from '../hooks/useSeasonStandings';
import { getParticipantDivisions } from '../utils/participantStats';
import { getDivisionCategories, getDivisionRows } from '../utils/standings';

function getSummaryDivisionIds(rows, username) {
  const categories = getDivisionCategories(rows);
  const matchingDivisions = categories
    .filter(category => getDivisionRows(rows, category).some(
      participant => participant.username.toLowerCase() === username.toLowerCase()
    ))
    .map(category => category.id);

  if (
    matchingDivisions.length === 0
    && categories.length === 0
    && rows.some(row => row.username.toLowerCase() === username.toLowerCase())
  ) {
    return ['overall'];
  }
  return matchingDivisions;
}

export default function ParticipantStats() {
  const { season: seasonSlug, participant: username } = useParams();
  const {
    standingsData,
    seasons,
    isLoading: standingsLoading,
    error: standingsError,
  } = useSeasonStandings();
  const {
    detailedData,
    isLoading: detailedLoading,
    exists: hasDetailedData,
    error: detailedError,
  } = useDetailedSeason(seasonSlug);
  const seasonName = seasonSlug?.replaceAll('_', ' ');
  const redirectState = notice => ({ notice, season: seasonName });

  if (standingsLoading || detailedLoading) {
    return <p role="status">Cargando las estadísticas del participante...</p>;
  }

  if (standingsError) {
    return (
      <Navigate
        to="/standings"
        replace
        state={redirectState(`No se pudo validar la temporada ${seasonName}: ${standingsError}`)}
      />
    );
  }

  const summaryRows = seasons.includes(seasonName) ? standingsData[seasonName] : null;
  if (!summaryRows) {
    return (
      <Navigate
        to="/standings"
        replace
        state={redirectState(`La temporada ${seasonName} no existe en la clasificación.`)}
      />
    );
  }

  if (detailedError) {
    return (
      <Navigate
        to="/standings"
        replace
        state={redirectState(`No se pudo cargar el detalle de ${seasonName}: ${detailedError}`)}
      />
    );
  }

  const summaryDivisionIds = getSummaryDivisionIds(summaryRows, username);
  const detailedDivisionIds = hasDetailedData
    ? getParticipantDivisions(detailedData.stages, username)
    : [];
  if (summaryDivisionIds.length === 0 && detailedDivisionIds.length === 0) {
    return (
      <Navigate
        to="/standings"
        replace
        state={redirectState(`No se encontró a ${username} en la temporada ${seasonName}.`)}
      />
    );
  }

  if (hasDetailedData && detailedDivisionIds.length > 0) {
    return (
      <DetailedParticipantStats
        key={`${seasonSlug}-${username}`}
        detailedData={detailedData}
        username={username}
        seasonSlug={seasonSlug}
        upsolvingBonus={detailedData.upsolvingBonus}
      />
    );
  }

  return (
    <BasicParticipantStats
      key={`${seasonSlug}-${username}`}
      rows={summaryRows}
      divisionIds={summaryDivisionIds}
      username={username}
      seasonSlug={seasonSlug}
    />
  );
}
