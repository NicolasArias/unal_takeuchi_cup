import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AtCoderContestLink from '../components/AtCoderContestLink';
import DivisionTabs from '../components/DivisionTabs';
import LiveUpdateStatus from '../components/LiveUpdateStatus';
import ParticipantPinButton from '../components/ParticipantPinButton';
import ParticipantAchievement, { ParticipantRankValue } from '../components/ParticipantAchievement';
import ParticipantPointsChart from '../components/ParticipantPointsChart';
import ParticipantRoundResults from '../components/ParticipantRoundResults';
import usePinnedParticipant from '../hooks/usePinnedParticipant';
import {
  getPendingUpsolveCount,
  getParticipantDivisions,
  getParticipantStats,
  getUpsolveOpportunities,
} from '../utils/participantStats';
import { getContestLabel, truncateProblemName } from '../utils/participantDisplay';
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

function formatDate(value) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return '—';

  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(timestamp));
}

function SolveProblemLink({ solve }) {
  const problemCode = solve.problemId.split('_').at(-1)?.toUpperCase();
  const problemName = truncateProblemName(solve.name);
  const content = (
    <>
      <strong>{problemCode}</strong>
      <span className="participant-problem-name" title={solve.name ?? ''}>
        {problemName}
      </span>
    </>
  );

  return solve.submissionLink ? (
    <a
      className="participant-solve-problem-link"
      href={solve.submissionLink}
      target="_blank"
      rel="noopener noreferrer"
    >
      {content}
    </a>
  ) : (
    <span className="participant-solve-problem-link">{content}</span>
  );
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
  const opportunities = useMemo(() => (
    getUpsolveOpportunities(detailedData, activeDivisionId, username)
  ), [detailedData, activeDivisionId, username]);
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
  const cutoffTime = Date.parse(detailedData.upsolvingCutoff);
  const upsolvingClosed = Number.isFinite(cutoffTime) && Date.now() > cutoffTime;
  const tabs = divisionIds.map(id => ({ id, label: getDivisionLabel(id) }));
  const pendingUpsolveCount = getPendingUpsolveCount(
    detailedData,
    activeDivisionId,
    username
  );
  const seasonName = seasonSlug.replaceAll('_', ' ');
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
          <small>AtCoder + bonificaciones por upsolving</small>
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
            upsolving. La posición puede cambiar continuamente a medida que varían los puntos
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
            cuántos puntos de ranking ganarías, cómo cambiarían tus puntos de Copa y tu puesto,
            y cómo variaría la distancia con participantes cercanos.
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

      <section
        id="participant-solves-section"
        className="participant-stats-section card"
        aria-labelledby="participant-solves-title"
      >
        <div className="participant-stats-section-heading">
          <div>
            <p className="participant-stats-eyebrow">Actividad</p>
            <h2 id="participant-solves-title">Problemas resueltos</h2>
          </div>
          <p>ATC: puntos obtenidos durante el contest. UP: resuelto después del contest.</p>
        </div>
        {solvedProblems.length > 0 ? (
          <>
            <div className="table-container participant-stats-table-container participant-solves-desktop">
              <table className="participant-stats-table">
                <thead>
                  <tr>
                    <th>Ronda</th>
                    <th>Problema</th>
                    <th>Tipo</th>
                    <th>Puntos</th>
                    <th>Fecha de resolución</th>
                  </tr>
                </thead>
                <tbody>
                  {solvedProblems.map(solve => (
                    <tr key={`${solve.stageIndex}-${solve.problemId}`}>
                      <td>
                        <AtCoderContestLink stage={solve.stage}>
                          {getContestLabel(solve.stage, solve.stageIndex)}
                        </AtCoderContestLink>
                      </td>
                      <td className="participant-problem-cell">
                        <SolveProblemLink solve={solve} />
                      </td>
                      <td>
                        <span className={solve.upsolved
                          ? 'participant-solve-upsolved'
                          : 'participant-solve-official'}
                        >
                          {solve.upsolved ? 'UP' : 'ATC'}
                        </span>
                      </td>
                      <td>{formatNumber(solve.obtainedScore)}</td>
                      <td>
                        <time dateTime={solve.submissionDate} title={solve.submissionDate}>
                          {formatDate(solve.submissionDate)}
                        </time>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="participant-mobile-card-list participant-solves-mobile">
              {solvedProblems.map(solve => (
                <li key={`${solve.stageIndex}-${solve.problemId}`}>
                  <article className="participant-mobile-card participant-solve-mobile-card">
                    <div className="participant-solve-mobile-header">
                      <AtCoderContestLink stage={solve.stage}>
                        {getContestLabel(solve.stage, solve.stageIndex)}
                      </AtCoderContestLink>
                      <span className={solve.upsolved
                        ? 'participant-solve-upsolved'
                        : 'participant-solve-official'}
                      >
                        {solve.upsolved ? 'UP' : 'ATC'}
                      </span>
                    </div>
                    <SolveProblemLink solve={solve} />
                    <div className="participant-solve-mobile-metrics">
                      <p>
                        <span>Puntos</span>
                        <strong>{formatNumber(solve.obtainedScore)}</strong>
                      </p>
                      <p>
                        <span>Resuelto</span>
                        <time dateTime={solve.submissionDate} title={solve.submissionDate}>
                          {formatDate(solve.submissionDate)}
                        </time>
                      </p>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="participant-stats-empty">
            Aún no hay problemas registrados para este participante.
          </p>
        )}
      </section>
    </section>
  );
}
