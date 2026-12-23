import './StandingsPodium.css';
import './StandingsTable.css';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ParticipantRankValue } from './ParticipantAchievement';
import PinnedParticipantIcon from './PinnedParticipantIcon';
import StandingsMobileCards from './StandingsMobileCards';
import { getAvailableNextRoundIndex } from '../utils/roundAvailability';
import {
  getRoundDetailPath,
  getStageCupPoints,
} from '../utils/standingsRounds';

export default function StandingsTable({
  rows,
  showStages = false,
  animateRows = false,
  animateTable = false,
  seasonSlug,
  divisionId,
  selectedUsername,
  pinnedUsername = null,
  detailedStages,
  activeRoundIndex = -1,
}) {
  const selectedRowRef = useRef(null);
  const stageCount = showStages
    ? Math.max(rows[0]?.stages?.length ?? 0, activeRoundIndex + 1)
    : 0;
  const nextRoundIndex = getAvailableNextRoundIndex(detailedStages);
  const isRoundInProgress = showStages && activeRoundIndex >= 0;
  const rowUsernames = rows.map(row => row.username).join('\0');

  useEffect(() => {
    if (!selectedRowRef.current) return;

    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches ?? false;
    selectedRowRef.current.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'center',
      inline: 'nearest',
    });
  }, [rowUsernames, selectedUsername]);

  const getRoundLink = (stageIndex, username) => getRoundDetailPath(
    stageIndex,
    username,
    detailedStages,
    seasonSlug,
    divisionId
  );
  const nextRoundLink = showStages
    && !isRoundInProgress
    && nextRoundIndex >= stageCount
    ? getRoundLink(nextRoundIndex)
    : null;

  return (
    <div className={`table-container${animateTable ? ' animate-fade-up delay-300' : ''}${showStages ? ' standings-table-container' : ''}`}>
      <table className={`standings-table${showStages ? ' standings-desktop-table' : ''}`}>
        <thead>
          <tr>
            <th className="rank-column">#</th>
            <th className="username-column">Usuario</th>
            <th>Puntaje</th>
            {Array.from({ length: stageCount }, (_, index) => (
              <th
                key={index}
                className={index === activeRoundIndex ? 'standings-current-round-column' : undefined}
              >
                {getRoundLink(index) ? (
                  <Link
                    className="round-detail-link"
                    to={getRoundLink(index)}
                    aria-label={`Ver detalle de la ronda ${index + 1}`}
                  >
                    Ronda {index + 1} <span aria-hidden="true">↗</span>
                  </Link>
                ) : (
                  `Ronda ${index + 1}`
                )}
                {index === activeRoundIndex && (
                  <span className="standings-current-round-status">
                    <span aria-hidden="true" />
                    EN CURSO
                  </span>
                )}
              </th>
            ))}
            {nextRoundLink && (
              <th>
                <Link
                  className="round-detail-link"
                  to={nextRoundLink}
                  aria-label={`Ver detalle de la próxima ronda, ronda ${nextRoundIndex + 1}`}
                >
                  Próxima ronda <span aria-hidden="true">↗</span>
                </Link>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            let rankClass = '';
            if (index === 0) rankClass = 'rank-1';
            else if (index === 1) rankClass = 'rank-2';
            else if (index === 2) rankClass = 'rank-3';
            const isSelected = Boolean(
              selectedUsername
              && row.username.toLowerCase() === selectedUsername.toLowerCase()
            );
            const isPinned = Boolean(
              pinnedUsername
              && row.username.toLowerCase() === pinnedUsername.toLowerCase()
            );
            const rowClassName = [
              animateRows ? 'animate-fade-up' : '',
              index < 3 ? `standings-podium-${index + 1}` : '',
              isSelected ? 'standings-selected-row' : '',
            ].filter(Boolean).join(' ');

            return (
              <tr
                key={row.username}
                ref={isSelected ? selectedRowRef : null}
                className={rowClassName || undefined}
                style={animateRows ? { animationDelay: `${index * 100}ms` } : undefined}
              >
                <td className="rank-cell">
                  <div className={`rank-badge ${rankClass}`}>
                    <ParticipantRankValue rank={index + 1}>{index + 1}</ParticipantRankValue>
                  </div>
                </td>
                <td className="username-cell">
                  <div style={{ fontWeight: 600 }}>
                    {seasonSlug ? (
                      <Link
                        className="participant-stats-link"
                        to={`/${encodeURIComponent(seasonSlug)}/participants/${encodeURIComponent(row.username)}`}
                      >
                        {row.username}
                      </Link>
                    ) : (
                      row.username
                    )}
                    <a
                      className="standings-atcoder-profile-link"
                      href={`https://atcoder.jp/users/${encodeURIComponent(row.username)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Ver perfil de AtCoder de ${row.username}`}
                      title="Ver perfil en AtCoder"
                    >
                      ↗
                    </a>
                    {isPinned && <PinnedParticipantIcon />}
                  </div>
                </td>
                <td className="score">{row.totalPoints}</td>
                {showStages && Array.from({ length: stageCount }, (_, stageIndex) => {
                  const stageScore = getStageCupPoints(
                    row,
                    stageIndex,
                    detailedStages,
                    divisionId
                  );
                  const roundLink = getRoundLink(stageIndex, row.username);
                  return (
                    <td
                      key={stageIndex}
                      className={stageIndex === activeRoundIndex ? 'standings-current-round-column' : undefined}
                    >
                      {roundLink ? (
                        <Link
                          className="round-detail-score-link"
                          to={roundLink}
                          aria-label={`Ver detalle de la ronda ${stageIndex + 1} para ${row.username}`}
                          title={stageIndex === activeRoundIndex
                            ? 'Ver detalle de la ronda en curso'
                            : 'Ver detalle de esta ronda'}
                        >
                          {stageScore} <span aria-hidden="true">ⓘ</span>
                        </Link>
                      ) : (
                        stageScore
                      )}
                    </td>
                  );
                })}
                {nextRoundLink && (
                  <td>
                    <Link
                      className="round-detail-score-link"
                      to={getRoundLink(nextRoundIndex, row.username)}
                      aria-label={`Ver detalle de la ronda ${nextRoundIndex + 1} para ${row.username}`}
                      title="Ver detalle de la próxima ronda"
                    >
                      Ver <span aria-hidden="true">ⓘ</span>
                    </Link>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {showStages && (
        <StandingsMobileCards
          key={`${seasonSlug}-${divisionId}`}
          rows={rows}
          seasonSlug={seasonSlug}
          divisionId={divisionId}
          selectedUsername={selectedUsername}
          pinnedUsername={pinnedUsername}
          detailedStages={detailedStages}
          activeRoundIndex={activeRoundIndex}
        />
      )}
    </div>
  );
}