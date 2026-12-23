import './ParticipantRoundResults.css';
import { Link, useNavigate } from 'react-router-dom';
import { getContestLabel } from '../utils/participantDisplay';
import { getParticipantRoundResults } from '../utils/participantRoundResults';

function formatNumber(value) {
  return new Intl.NumberFormat('es-CO').format(value);
}

export default function ParticipantRoundResults({
  detailedData,
  divisionId,
  divisionLabel,
  seasonSlug,
  username,
}) {
  const navigate = useNavigate();
  const results = getParticipantRoundResults(detailedData, divisionId, username);
  const getRoundPath = stageIndex => (
    `/${encodeURIComponent(seasonSlug)}/rounds/${stageIndex + 1}?category=${encodeURIComponent(divisionId)}&username=${encodeURIComponent(username)}`
  );

  if (results.length === 0) return null;

  return (
    <section
      className="participant-stats-section card"
      aria-labelledby="participant-round-results-title"
    >
      <div className="participant-stats-section-heading">
        <div>
          <p className="participant-stats-eyebrow">Desempeño por ronda</p>
          <h2 id="participant-round-results-title">Resultados de cada ronda</h2>
        </div>
        <p>Selecciona una ronda para ver el detalle en {divisionLabel}.</p>
      </div>
      <div className="table-container participant-stats-table-container participant-round-results-table-container">
        <table className="participant-stats-table participant-round-results-table">
          <thead>
            <tr>
              <th>Ronda</th>
              <th>Posición</th>
              <th>Puntos de Copa</th>
              <th>Puntos de Copa acumulados</th>
              <th>Puntos de ranking acumulados</th>
            </tr>
          </thead>
          <tbody>
            {results.map((result) => {
              const roundName = getContestLabel(result.stage, result.stageIndex);
              const roundPath = getRoundPath(result.stageIndex);

              return (
                <tr
                  key={result.stage.id ?? result.stageIndex}
                  className="participant-round-results-row"
                  onClick={(event) => {
                    if (event.target instanceof Element && event.target.closest('a')) return;
                    navigate(roundPath);
                  }}
                >
                  <td>
                    <Link
                      to={roundPath}
                      aria-label={`Ver ronda ${result.stageIndex + 1}, ${roundName}, de ${username} en ${divisionLabel}`}
                    >
                      Ronda {result.stageIndex + 1} · {roundName}
                    </Link>
                  </td>
                  <td>{result.position}</td>
                  <td>{formatNumber(result.cupPoints)}</td>
                  <td>{formatNumber(result.cumulativeCupPoints)}</td>
                  <td>{formatNumber(result.cumulativeRankPoints)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="participant-round-results-cards">
        {results.map(result => {
          const roundName = getContestLabel(result.stage, result.stageIndex);
          const roundPath = getRoundPath(result.stageIndex);

          return (
            <li key={result.stage.id ?? result.stageIndex}>
              <article className="participant-round-results-card">
                <Link
                  to={roundPath}
                  aria-label={`Ver ronda ${result.stageIndex + 1}, ${roundName}, de ${username} en ${divisionLabel}`}
                >
                  <span>Ronda {result.stageIndex + 1}</span>
                  <strong>{roundName}</strong>
                  <span aria-hidden="true">↗</span>
                </Link>
                <dl>
                  <div>
                    <dt>Posición</dt>
                    <dd>{result.position}</dd>
                  </div>
                  <div>
                    <dt>Puntos de Copa</dt>
                    <dd>{formatNumber(result.cupPoints)}</dd>
                  </div>
                  <div>
                    <dt>Puntos de Copa acumulados</dt>
                    <dd>{formatNumber(result.cumulativeCupPoints)}</dd>
                  </div>
                  <div>
                    <dt>Puntos de ranking acumulados</dt>
                    <dd>{formatNumber(result.cumulativeRankPoints)}</dd>
                  </div>
                </dl>
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
