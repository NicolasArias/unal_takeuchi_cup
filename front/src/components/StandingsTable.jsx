import './StandingsTable.css';
import { Link } from 'react-router-dom';

export default function StandingsTable({
  rows,
  showStages = false,
  animateRows = false,
  animateTable = false,
  seasonSlug,
  divisionId,
  detailedStages,
}) {
  const stageCount = showStages ? rows[0]?.stages?.length ?? 0 : 0;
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
                    aria-label={`Ver detalle de la etapa ${index + 1}`}
                  >
                    Etapa {index + 1} <span aria-hidden="true">↗</span>
                  </Link>
                ) : (
                  `Etapa ${index + 1}`
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            let rankClass = '';
            if (index === 0) rankClass = 'rank-1';
            else if (index === 1) rankClass = 'rank-2';
            else if (index === 2) rankClass = 'rank-3';

            return (
              <tr
                key={row.username}
                className={animateRows ? 'animate-fade-up' : undefined}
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
                        aria-label={`Ver detalle de la etapa ${stageIndex + 1} para ${row.username}`}
                        title="Ver detalle de esta ronda"
                      >
                        {stageScore} <span aria-hidden="true">ⓘ</span>
                      </Link>
                    ) : (
                      stageScore
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}