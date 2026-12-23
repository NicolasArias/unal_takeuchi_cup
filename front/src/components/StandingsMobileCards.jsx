import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ParticipantRankValue } from './ParticipantAchievement';
import PinnedParticipantIcon from './PinnedParticipantIcon';
import TableHeaderHelp from './TableHeaderHelp';
import {
  getFeaturedRoundIndex,
  getRoundDetailPath,
  getStageCupPoints,
} from '../utils/standingsRounds';
import { getAvailableNextRoundIndex } from '../utils/roundAvailability';

export default function StandingsMobileCards({
  rows,
  seasonSlug,
  divisionId,
  selectedUsername,
  pinnedUsername = null,
  detailedStages,
  activeRoundIndex,
}) {
  const [expandedUsername, setExpandedUsername] = useState(null);
  const selectedSummaryRef = useRef(null);
  const stageCount = Math.max(
    rows[0]?.stages?.length ?? 0,
    activeRoundIndex + 1
  );
  const nextRoundIndex = getAvailableNextRoundIndex(detailedStages);
  const isRoundInProgress = activeRoundIndex >= 0;
  const hasNextRoundLink = !isRoundInProgress
    && nextRoundIndex >= stageCount
    && Boolean(getRoundDetailPath(
      nextRoundIndex,
      undefined,
      detailedStages,
      seasonSlug,
      divisionId
    ));
  const featuredRoundIndex = getFeaturedRoundIndex(
    detailedStages,
    divisionId,
    activeRoundIndex
  );
  const isFeaturedRoundInProgress = featuredRoundIndex === activeRoundIndex
    && activeRoundIndex >= 0;
  const isFeaturedRoundUpcoming = !isFeaturedRoundInProgress
    && featuredRoundIndex === nextRoundIndex;
  const featuredRoundLabel = isFeaturedRoundInProgress
    ? 'Ver contest en curso'
    : isFeaturedRoundUpcoming
      ? 'Ver próximo contest'
      : 'Ver última ronda';
  const roundIndices = [
    ...Array.from({ length: stageCount }, (_, index) => index),
    ...(hasNextRoundLink ? [nextRoundIndex] : []),
  ];

  useEffect(() => {
    if (!selectedSummaryRef.current) return;

    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches ?? false;
    selectedSummaryRef.current.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'center',
      inline: 'nearest',
    });
  }, [selectedUsername]);

  return (
    <div className="standings-mobile-cards">
      <ul className="standings-mobile-card-list">
        {rows.map((row, index) => {
          const isExpanded = expandedUsername === row.username;
          const isSelected = Boolean(
            selectedUsername
            && row.username.toLowerCase() === selectedUsername.toLowerCase()
          );
          const isPinned = Boolean(
            pinnedUsername
            && row.username.toLowerCase() === pinnedUsername.toLowerCase()
          );
          const podiumClass = index < 3 ? `standings-podium-${index + 1}` : '';
          const featuredRoundLink = featuredRoundIndex >= 0
            ? getRoundDetailPath(
              featuredRoundIndex,
              row.username,
              detailedStages,
              seasonSlug,
              divisionId
            )
            : null;
          const detailsId = `standings-mobile-details-${index}`;

          return (
            <li key={row.username}>
              <article className={`standings-mobile-card${podiumClass ? ` ${podiumClass}` : ''}${isSelected ? ' is-selected' : ''}`}>
                <button
                  ref={isSelected ? selectedSummaryRef : null}
                  type="button"
                  className="standings-mobile-summary"
                  aria-expanded={isExpanded}
                  aria-controls={detailsId}
                  aria-label={`${isExpanded ? 'Ocultar' : 'Mostrar'} rondas de ${row.username}`}
                  onClick={() => setExpandedUsername(
                    current => current === row.username ? null : row.username
                  )}
                >
                  <span className="standings-mobile-summary-heading">
                    <ParticipantRankValue rank={index + 1}>
                      {index + 1}
                    </ParticipantRankValue>
                    <strong>
                      {row.username}
                      {isPinned && <PinnedParticipantIcon />}
                    </strong>
                    <span className="standings-mobile-toggle" aria-hidden="true">
                      {isExpanded ? '−' : '+'}
                    </span>
                  </span>
                  <span className="standings-mobile-total">
                    {row.totalPoints} <small>puntos de Copa</small>
                  </span>
                </button>
                {featuredRoundLink ? (
                  <Link
                    className="standings-mobile-featured-round"
                    to={featuredRoundLink}
                    aria-label={`${featuredRoundLabel}: ronda ${featuredRoundIndex + 1} para ${row.username}`}
                  >
                    <span>{featuredRoundLabel}</span>
                    <strong>Ronda {featuredRoundIndex + 1} ↗</strong>
                  </Link>
                ) : (
                  <p className="standings-mobile-no-round">
                    No hay rondas disponibles para esta división.
                  </p>
                )}
                <div
                  id={detailsId}
                  className="standings-mobile-details"
                  hidden={!isExpanded}
                >
                  {isExpanded && (
                    <>
                      <div className="standings-mobile-profile-links">
                        {seasonSlug && (
                          <Link
                            to={`/${encodeURIComponent(seasonSlug)}/participants/${encodeURIComponent(row.username)}`}
                          >
                            Ver perfil de participante
                          </Link>
                        )}
                      </div>
                      <ul className="standings-mobile-round-list">
                        {roundIndices.map(stageIndex => {
                          const isUpcomingRound = stageIndex >= stageCount;
                          const stage = detailedStages?.[stageIndex];
                          const roundLink = getRoundDetailPath(
                            stageIndex,
                            row.username,
                            detailedStages,
                            seasonSlug,
                            divisionId
                          );

                          return (
                            <li
                              key={stageIndex}
                              className={stageIndex === activeRoundIndex
                                ? 'standings-mobile-round is-current'
                                : 'standings-mobile-round'}
                            >
                              <div>
                                <strong>Ronda {stageIndex + 1}</strong>
                                {stage?.name && <small>{stage.name}</small>}
                                {stageIndex === activeRoundIndex && (
                                  <span className="standings-mobile-round-status">
                                    EN CURSO
                                  </span>
                                )}
                              </div>
                              <strong className="standings-mobile-round-score">
                                {isUpcomingRound
                                  ? '—'
                                  : getStageCupPoints(
                                    row,
                                    stageIndex,
                                    detailedStages,
                                    divisionId
                                  )}
                                {!isUpcomingRound && (
                                  <TableHeaderHelp
                                    label={`Puntos de Copa de la ronda ${stageIndex + 1}`}
                                    description={stageIndex === activeRoundIndex
                                      ? 'Puntos provisionales de Copa según la posición actual del participante en esta división. Pueden cambiar mientras el contest siga en curso.'
                                      : 'Puntos de Copa asignados según la posición final del participante en esta división. Se acumulan para determinar la clasificación global; no son puntos de AtCoder ni puntaje de desempeño.'}
                                  />
                                )}
                              </strong>
                              {roundLink ? (
                                <Link
                                  to={roundLink}
                                  aria-label={`Ver detalle de la ronda ${stageIndex + 1} para ${row.username}`}
                                >
                                  {isUpcomingRound ? 'Próxima ronda ↗' : 'Ver detalle ↗'}
                                </Link>
                              ) : (
                                <span className="standings-mobile-round-unavailable">
                                  Detalle no disponible
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  )}
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
