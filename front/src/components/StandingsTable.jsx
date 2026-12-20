import './StandingsTable.css';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { getAvailableNextRoundIndex } from '../utils/roundAvailability';

export default function StandingsTable({
  rows,
  showStages = false,
  animateRows = false,
  animateTable = false,
  seasonSlug,
  divisionId,
  selectedUsername,
  detailedStages,
}) {
  const selectedRowRef = useRef(null);
  const stageCount = showStages ? rows[0]?.stages?.length ?? 0 : 0;
  const nextRoundIndex = getAvailableNextRoundIndex(detailedStages);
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

  const getRoundLink = (stageIndex, username) => {
    const stage = detailedStages?.[stageIndex];
    if (!seasonSlug || !divisionId || !stage?.divisions?.some(item => item.id === divisionId)) {
      return null;
    }

    const query = `category=${encodeURIComponent(divisionId)}${
      username ? `&username=${encodeURIComponent(username)}` : ''
    }`;
    return `/${encodeURIComponent(seasonSlug)}/rounds/${stageIndex + 1}?${query}`;
  };
  const nextRoundLink = showStages && nextRoundIndex >= stageCount
    ? getRoundLink(nextRoundIndex)
    : null;

  return (
    <div className={`table-container${animateTable ? ' animate-fade-up delay-300' : ''}`}>
      <table className="standings-table">
        <thead>
          <tr>
            <th className="rank-column">#</th>
            <th className="username-column">Usuario</th>
            <th>Puntaje</th>
            {Array.from({ length: stageCount }, (_, index) => (
              <th key={index}>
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
            const rowClassName = [
              animateRows ? 'animate-fade-up' : '',
              isSelected ? 'standings-selected-row' : '',
            ].filter(Boolean).join(' ');

            return (
              <tr
                key={row.username}
                ref={isSelected ? selectedRowRef : null}
                className={rowClassName || undefined}
                style={animateRows ? { animationDelay: `${index * 100}ms` } : undefined}
              >
                <td className="rank-cell"><div className={`rank-badge ${rankClass}`}>{index + 1}</div></td>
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
                  </div>
                </td>
                <td className="score">{row.totalPoints}</td>
                {showStages && row.stages?.map((stageScore, stageIndex) => (
                  <td key={stageIndex}>
                    {getRoundLink(stageIndex, row.username) ? (
                      <Link
                        className="round-detail-score-link"
                        to={getRoundLink(stageIndex, row.username)}
                        aria-label={`Ver detalle de la ronda ${stageIndex + 1} para ${row.username}`}
                        title="Ver detalle de esta ronda"
                      >
                        {stageScore} <span aria-hidden="true">ⓘ</span>
                      </Link>
                    ) : (
                      stageScore
                    )}
                  </td>
                ))}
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
    </div>
  );
}