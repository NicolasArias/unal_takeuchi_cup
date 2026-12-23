import { useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import useSeasonStandings from '../hooks/useSeasonStandings';
import useDetailedSeason from '../hooks/useDetailedSeason';
import DivisionTabs from '../components/DivisionTabs';
import LiveUpdateStatus from '../components/LiveUpdateStatus';
import StandingsTable from '../components/StandingsTable';
import TournamentCountdown from '../components/TournamentCountdown';
import useTournamentCountdown from '../hooks/useTournamentCountdown';
import usePinnedParticipant from '../hooks/usePinnedParticipant';
import { completeSelectionWithPin } from '../utils/pinnedParticipants';
import { getDivisionCategories, getDivisionRows } from '../utils/standings';

export default function Standings() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const tournamentStatus = useTournamentCountdown();
  const { standingsData, seasons, isLoading, error } = useSeasonStandings();
  const [selectedSeason, setSelectedSeason] = useState(location.state?.season ?? null);
  const activeSeason = seasons.includes(selectedSeason) ? selectedSeason : seasons[0];
  const seasonSlug = activeSeason?.replaceAll(' ', '_');
  const { pinnedParticipant, storageError: pinStorageError } = usePinnedParticipant(seasonSlug);
  const hasUsernameQuery = searchParams.has('username');
  const hasDivisionQuery = searchParams.has('division') || searchParams.has('category');
  const hasSelectionQuery = hasUsernameQuery || hasDivisionQuery;
  const hasExplicitSelection = hasSelectionQuery || Boolean(location.state?.division);
  const [categorySelection, setCategorySelection] = useState({ season: null, id: null });
  const tabCategoryId = categorySelection.season === activeSeason
    ? categorySelection.id
    : null;
  const seasonData = standingsData[activeSeason];
  const categories = getDivisionCategories(seasonData);
  const pinDivisionAvailable = categories.some(
    category => category.id === pinnedParticipant?.divisionId
  ) || (categories.length === 0 && pinnedParticipant?.divisionId === 'overall');
  const compatiblePin = pinDivisionAvailable ? pinnedParticipant : null;
  const querySelection = completeSelectionWithPin(compatiblePin, {
    username: searchParams.get('username'),
    divisionId: searchParams.get('division')
      ?? searchParams.get('category')
      ?? location.state?.division,
    hasUsernameQuery,
    hasDivisionQuery: hasDivisionQuery || Boolean(location.state?.division),
  });
  const requestedCategoryId = tabCategoryId
    ?? querySelection.divisionId
    ?? location.state?.division
    ?? (!hasExplicitSelection ? pinnedParticipant?.divisionId : null);
  const selectedUsername = hasSelectionQuery
    ? querySelection.username
    : hasExplicitSelection
      ? null
      : pinnedParticipant?.username;
  const activeCategory = categories.find(category => category.id === requestedCategoryId) ?? categories[0];
  const activeCategoryId = activeCategory?.id
    ?? (categories.length === 0 ? 'overall' : null);
  const isPinnedDivisionActive = pinnedParticipant?.divisionId === activeCategoryId;
  const isPinnedDivisionSelected = !hasExplicitSelection
    && isPinnedDivisionActive;
  const isCompletedPinDivisionSelected = querySelection.completedFromPin
    && querySelection.divisionId === activeCategoryId;
  const visibleData = getDivisionRows(seasonData, activeCategory);
  const { detailedData, error: detailedError } = useDetailedSeason(seasonSlug);

  return (
    <>
      <TournamentCountdown
        {...tournamentStatus}
        compact={['running', 'upsolving', 'ended'].includes(tournamentStatus.phase)}
      />

      {location.state?.notice && (
        <p className="round-detail-redirect-notice" role="alert">
          {location.state.notice}
        </p>
      )}
      {pinStorageError && <p role="alert">{pinStorageError}</p>}
      {detailedError && (
        <p role="alert">
          No se pudieron cargar los detalles de las rondas: {detailedError}
        </p>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '2rem', marginBottom: '3rem' }}>
        <div>
          <h1 className="page-title animate-flicker" style={{ margin: 0, textAlign: 'left' }}>Clasificación Global</h1>
          <p className="page-subtitle" style={{ margin: 0, marginTop: '0.5rem', textAlign: 'left' }}>Tabla de posiciones actual en todas las rondas de AtCoder.</p>
          <LiveUpdateStatus />
        </div>
        <select
          value={activeSeason ?? ''}
          onChange={(e) => setSelectedSeason(e.target.value)}
          disabled={isLoading || seasons.length === 0}
          style={{
            fontSize: '1rem',
            padding: '0.6rem 1.2rem',
            borderRadius: '2px',
            backgroundColor: 'rgba(5, 5, 8, 0.9)',
            color: 'var(--neon-green)',
            border: '2px solid var(--neon-green)',
            boxShadow: '0 0 10px var(--neon-green)',
            cursor: 'pointer',
            fontFamily: 'var(--font-header)',
            textTransform: 'uppercase'
          }}
        >
          {seasons.map(season => (
            <option key={season} value={season}>{season}</option>
          ))}
        </select>
      </div>

      {error ? (
        <p role="alert">No se pudieron cargar los resultados: {error}</p>
      ) : isLoading ? (
        <p role="status">Cargando resultados...</p>
      ) : seasonData && seasonData.length > 0 ? (
        <>
          <div className="standings-swipe-hint" style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.8rem' }}>
            <span style={{ color: 'var(--neon-green)', fontSize: '0.9rem', letterSpacing: '1px', textShadow: '0 0 5px var(--neon-green)' }}>
              ➡️ Desliza a la derecha para ver más rondas
            </span>
          </div>

          <DivisionTabs
            categories={categories}
            activeCategoryId={activeCategoryId}
            onSelect={id => setCategorySelection({ season: activeSeason, id })}
          />

          <StandingsTable
            rows={visibleData}
            showStages
            animateRows
            animateTable
            seasonSlug={seasonSlug}
            divisionId={activeCategory?.id}
            pinnedUsername={isPinnedDivisionActive ? pinnedParticipant?.username : null}
            selectedUsername={(
              (hasExplicitSelection && (
                !querySelection.completedFromPin || isCompletedPinDivisionSelected
              ))
              || isPinnedDivisionSelected
            ) ? selectedUsername : null}
            detailedStages={detailedData?.stages}
            activeRoundIndex={(
              tournamentStatus.phase === 'running'
              && tournamentStatus.seasonSlug === seasonSlug
            )
              ? tournamentStatus.stage.index
              : -1}
          />
        </>
      ) : (
        <div 
          className="animate-fade-up delay-300"
          style={{ 
            textAlign: 'center', 
            padding: '5rem 2rem', 
            border: '1px solid rgba(0, 255, 255, 0.2)', 
            backgroundColor: 'rgba(5, 5, 10, 0.8)',
            boxShadow: 'inset 0 0 20px rgba(0, 255, 255, 0.05)',
            marginTop: '2rem',
            borderRadius: '4px',
            position: 'relative',
            overflow: 'hidden'
          }}
        >
          <div style={{
            position: 'absolute',
            top: 0, left: 0, right: 0, bottom: 0,
            backgroundImage: 'linear-gradient(rgba(0, 255, 255, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 255, 255, 0.05) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
            zIndex: 0
          }}></div>
          
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ fontSize: '3.5rem', marginBottom: '1.5rem', opacity: 0.9 }}>📡</div>
            <h2 style={{ color: 'var(--neon-cyan)', fontFamily: 'var(--font-header)', textTransform: 'uppercase', letterSpacing: '2px', margin: '0 0 1rem 0', textShadow: '0 0 10px rgba(0, 255, 255, 0.6)' }}>Sin Resultados</h2>
            <p style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: '1.2rem', margin: 0, letterSpacing: '0.5px' }}>Aún no hay puntuaciones disponibles para esta temporada.</p>
          </div>
        </div>
      )}
    </>
  );
}
