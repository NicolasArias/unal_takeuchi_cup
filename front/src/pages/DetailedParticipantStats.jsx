import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DivisionTabs from '../components/DivisionTabs';
import LiveUpdateStatus from '../components/LiveUpdateStatus';
import ParticipantPinButton from '../components/ParticipantPinButton';
import ParticipantAchievement, { ParticipantRankValue } from '../components/ParticipantAchievement';
import ParticipantPointsChart from '../components/ParticipantPointsChart';
import ParticipantRoundResults from '../components/ParticipantRoundResults';
import VideoCard from '../components/VideoCard';
import ParticipantSolvedProblems from './ParticipantSolvedProblems';
import usePinnedParticipant from '../hooks/usePinnedParticipant';
import {
  getPendingUpsolveCount,
  getParticipantDivisions,
  getParticipantStats,
  getVideoBonusOpportunities,
  isVideoSubmissionOpen,
  getUpsolveOpportunities,
} from '../utils/participantStats';
import { getParticipantTimeline } from '../utils/participantTimeline';
import UpsolveOpportunitiesTable from './UpsolveOpportunitiesTable';

function getDivisionLabel(id) {
  return id
    .replace(/^division-/, 'División ')
    .replace(/-women$/, ' mujeres');
}

function formatNumber(value) {
  return new Intl.NumberFormat('es-CO').format(value);
}

export default function DetailedParticipantStats({
  detailedData,
  username,
  seasonSlug,
  upsolvingBonus,
}) {
  useEffect(() => {
    const sectionId = window.location.hash.slice(1);
    if (!sectionId) return;

    document.getElementById(sectionId)?.scrollIntoView({ block: 'start' });
  }, []);

  const divisionIds = getParticipantDivisions(detailedData.stages, username);
  const [currentTime, setCurrentTime] = useState(Date.now);
  useEffect(() => {
    const intervalId = window.setInterval(
      () => setCurrentTime(Date.now()),
      60_000
    );
    return () => window.clearInterval(intervalId);
  }, []);

  const { pinnedParticipant } = usePinnedParticipant(seasonSlug);
  const pinnedDivisionId = pinnedParticipant?.username.toLowerCase() === username.toLowerCase()
    ? pinnedParticipant.divisionId
    : null;
  const [selectedDivisionId, setSelectedDivisionId] = useState(
    divisionIds.includes(pinnedDivisionId) ? pinnedDivisionId : divisionIds[0]
  );
  const activeDivisionId = divisionIds.includes(selectedDivisionId)
    ? selectedDivisionId
    : divisionIds[0];
  const stats = getParticipantStats(detailedData, activeDivisionId, username);
  const timeline = getParticipantTimeline(detailedData, activeDivisionId, username);
  const opportunities = getUpsolveOpportunities(
    detailedData,
    activeDivisionId,
    username,
    currentTime
  );
  const videoBonusOpportunities = getVideoBonusOpportunities(
    detailedData,
    activeDivisionId,
    username,
    currentTime
  );
  const hasUpsolvingBonus = Number.isInteger(upsolvingBonus) && upsolvingBonus > 0;

  if (!stats) {
    return (
      <p className="participant-stats-message" role="alert">
        No hay estadísticas detalladas para este participante en esta división.
      </p>
    );
  }

  const solvedProblems = [...stats.solves].sort((left, right) => (
    left.stageIndex - right.stageIndex
    || left.problemId.localeCompare(right.problemId, undefined, { numeric: true })
  ));
  const videoSubmissionOpen = isVideoSubmissionOpen(detailedData, currentTime);
  const cutoffTime = Date.parse(detailedData.upsolvingCutoff);
  const upsolvingClosed = Number.isFinite(cutoffTime) && currentTime > cutoffTime;
  const tabs = divisionIds.map(id => ({ id, label: getDivisionLabel(id) }));
  const pendingUpsolveCount = getPendingUpsolveCount(
    detailedData,
    activeDivisionId,
    username,
    currentTime
  );
  const seasonName = seasonSlug.replaceAll('_', ' ');
  const participantVideos = (detailedData.videos ?? []).filter(video => (
    video.handle.toLowerCase() === username.toLowerCase()
  ));
  const standingsTo = {
    pathname: '/standings',
    search: `?division=${encodeURIComponent(activeDivisionId)}&username=${encodeURIComponent(username)}`,
  };
  const standingsState = { season: seasonName, division: activeDivisionId };

  return (
    <section className="participant-stats-page">
      <Link
        className="participant-stats-back"
        to={standingsTo}
        state={standingsState}
      >
        ← Volver a la clasificación
      </Link>
      <header className="participant-stats-header">
        <div className="participant-stats-header-labels">
          <p className="participant-stats-kicker">{getDivisionLabel(activeDivisionId)}</p>
          <p className="participant-stats-season">
            {seasonSlug.replaceAll('_', ' ')}
          </p>
        </div>
        <div className="participant-stats-name-row">
          <h1 className="page-title">{username}</h1>
          <ParticipantPinButton
            seasonSlug={seasonSlug}
            username={username}
            divisionId={activeDivisionId}
            divisionLabel={getDivisionLabel(activeDivisionId)}
          />
        </div>
        {stats.profile?.fullName && (
          <p className="participant-stats-full-name">{stats.profile.fullName}</p>
        )}
        {stats.profile?.Institution && (
          <p className="participant-stats-institution">{stats.profile.Institution}</p>
        )}
        <a
          className="participant-stats-atcoder-link"
          href={`https://atcoder.jp/users/${encodeURIComponent(username)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Ver perfil de AtCoder ↗
        </a>
        <LiveUpdateStatus />
      </header>

      {tabs.length > 1 && (
        <DivisionTabs
          categories={tabs}
          activeCategoryId={activeDivisionId}
          onSelect={setSelectedDivisionId}
        />
      )}

      <ParticipantAchievement
        rank={stats.currentRank}
        divisionLabel={getDivisionLabel(activeDivisionId)}
      />

      <section className="participant-stats-summary" aria-label="Resumen del participante">
        <Link
          className="participant-stat-card participant-stat-card-link"
          to={standingsTo}
          state={standingsState}
        >
          <span>Puesto actual</span>
          <strong><ParticipantRankValue rank={stats.currentRank} /></strong>
          <small>de {stats.totalParticipants} participantes · Ver clasificación</small>
        </Link>
        <a
          className="participant-stat-card participant-stat-card-link"
          href="#participant-points-chart"
          aria-label="Ver puntos de Copa en la gráfica"
        >
          <span>Puntos de la Copa</span>
          <strong>{formatNumber(stats.totalCupPoints)}</strong>
          <small>Ver evolución en la gráfica</small>
        </a>
        <a
          className="participant-stat-card participant-stat-card-link"
          href="#participant-points-chart"
          aria-label="Ver puntos de ranking en la gráfica"
        >
          <span>Puntos de ranking acumulados</span>
          <strong>{formatNumber(stats.rankPoints)}</strong>
          <small>AtCoder + bonificaciones por upsolving y videos</small>
        </a>
        <a
          className="participant-stat-card participant-stat-card-link"
          href="#participant-solves-section"
          aria-label="Ir a la tabla de problemas resueltos"
        >
          <span>Problemas resueltos</span>
          <strong>{stats.solvedCount}</strong>
          <small>{stats.upsolvedCount} por upsolving · Ver tabla</small>
        </a>
        <article className="participant-stat-card">
          <span>Mejor puesto en AtCoder</span>
          {stats.bestAtcoderStandingsUrl ? (
            <a
              className="participant-stat-card-value-link"
              href={stats.bestAtcoderStandingsUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Ver el puesto en el ranking oficial de AtCoder"
              aria-label={`Ver el puesto ${stats.bestAtcoderRank} de ${username} en el ranking oficial de AtCoder`}
            >
              <strong>#{stats.bestAtcoderRank} ↗</strong>
            </a>
          ) : (
            <strong>{stats.bestAtcoderRank ?? '—'}</strong>
          )}
          <small>{stats.bestAtcoderContestLabel ?? 'Ranking oficial de AtCoder'}</small>
        </article>
        <a
          className="participant-stat-card participant-stat-card-link participant-stat-card-upsolve"
          href="#participant-upsolve-section"
          aria-label="Ir a oportunidades de upsolving pendientes"
        >
          <span>Problemas pendientes de upsolving</span>
          <strong>{pendingUpsolveCount}</strong>
          <small>Ver oportunidades</small>
        </a>
      </section>


      <ParticipantRoundResults
        detailedData={detailedData}
        divisionId={activeDivisionId}
        divisionLabel={getDivisionLabel(activeDivisionId)}
        seasonSlug={seasonSlug}
        username={username}
      />

      <section
        id="participant-points-chart"
        className="participant-stats-section card"
        aria-labelledby="participant-chart-title"
      >
        <div className="participant-stats-section-heading">
          <div>
            <p className="participant-stats-eyebrow">Progreso en el torneo</p>
            <h2 id="participant-chart-title">Evolución de puntos</h2>
          </div>
          <p>
            Los puntos de ranking aumentan al finalizar cada ronda y al obtener puntos por
            upsolving o videos aprobados. La posición puede cambiar continuamente a medida que varían los puntos
            de ranking de los participantes. Los Puntos de la Copa también pueden cambiar si
            se modifica el orden de una ronda.
          </p>
        </div>
        <ParticipantPointsChart points={timeline} />
      </section>

      <section
        id="participant-upsolve-section"
        className="participant-stats-section card"
        aria-labelledby="participant-upsolve-title"
      >
        <div className="participant-stats-section-heading">
          <div>
            <p className="participant-stats-eyebrow">Oportunidades vigentes</p>
            <h2 id="participant-upsolve-title">Problemas pendientes de upsolving</h2>
          </div>
        </div>
        {hasUpsolvingBonus && (
          <p className="participant-upsolve-explainer">
            Cada problema puede sumar el {upsolvingBonus}% de sus puntos ATC. En cada oportunidad verás
            cuántos puntos de ranking ganarías en esa ronda, cómo cambiarían tu puesto en la ronda
            y en la Copa, y cómo variaría la distancia con participantes cercanos de esa ronda.
          </p>
        )}
        {!hasUpsolvingBonus ? (
          <p className="participant-stats-empty">
            Esta temporada no contempla bonificación por upsolving.
          </p>
        ) : upsolvingClosed ? (
          <p className="participant-stats-empty">
            El plazo para obtener puntos por upsolving ya terminó.
          </p>
        ) : opportunities.length > 0 ? (
          <UpsolveOpportunitiesTable
            opportunities={opportunities}
            currentRank={stats.currentRank}
            seasonSlug={seasonSlug}
          />
        ) : (
          <p className="participant-stats-empty">
            No hay problemas pendientes con bonificación de upsolving para esta división.
          </p>
        )}
      </section>

      <ParticipantSolvedProblems
        solvedProblems={solvedProblems}
        videoBonusOpportunities={videoBonusOpportunities}
        videoSubmissionOpen={videoSubmissionOpen}
        seasonSlug={seasonSlug}
      />

      {participantVideos.length > 0 && (
        <section
          className="participant-stats-section card"
          aria-labelledby="participant-videos-title"
        >
          <div className="participant-stats-section-heading">
            <div>
              <p className="participant-stats-eyebrow">Aportes a la comunidad</p>
              <h2 id="participant-videos-title">Soluciones en video</h2>
            </div>
          </div>
          <div className="videos-grid videos-grid-related">
            {participantVideos.map(video => <VideoCard key={video.id} video={video} compact />)}
          </div>
        </section>
      )}
    </section>
  );
}
