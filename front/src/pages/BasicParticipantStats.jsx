import { useState } from 'react';
import { Link } from 'react-router-dom';
import DivisionTabs from '../components/DivisionTabs';
import LiveUpdateStatus from '../components/LiveUpdateStatus';
import ParticipantPinButton from '../components/ParticipantPinButton';
import ParticipantAchievement, { ParticipantRankValue } from '../components/ParticipantAchievement';
import usePinnedParticipant from '../hooks/usePinnedParticipant';
import { getDivisionCategories, getDivisionRows } from '../utils/standings';

function formatNumber(value) {
  return new Intl.NumberFormat('es-CO').format(value);
}

function getDivisionLabel(id) {
  if (id === 'overall') return 'Clasificación general';
  return id
    .replace(/^division-/, 'División ')
    .replace(/-women$/, ' mujeres');
}

function getLeaderboard(rows, category) {
  if (category?.id === 'overall') return rows;
  return getDivisionRows(rows, category);
}

function findParticipant(rows, username) {
  return rows.find(row => row.username.toLowerCase() === username.toLowerCase());
}

export default function BasicParticipantStats({
  rows,
  divisionIds,
  seasonSlug,
  username,
}) {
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
  const category = activeDivisionId === 'overall'
    ? { id: 'overall' }
    : getDivisionCategories(rows).find(item => item.id === activeDivisionId);
  const leaderboard = getLeaderboard(rows, category);
  const rank = leaderboard.findIndex(row => (
    row.username.toLowerCase() === username.toLowerCase()
  )) + 1;
  const participant = findParticipant(leaderboard, username);
  const roundPoints = participant?.stages ?? [];
  const tabs = divisionIds.map(id => ({ id, label: getDivisionLabel(id) }));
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
        {participant?.fullName && (
          <p className="participant-stats-full-name">{participant.fullName}</p>
        )}
        {participant?.Institution && (
          <p className="participant-stats-institution">{participant.Institution}</p>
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
        rank={rank}
        divisionLabel={getDivisionLabel(activeDivisionId)}
      />

      <p className="participant-stats-basic-notice">
        Esta temporada conserva solo resultados resumidos. No hay datos detallados de problemas,
        puntos de ranking ni upsolving.
      </p>

      <section className="participant-stats-summary" aria-label="Resumen del participante">
        <Link
          className="participant-stat-card participant-stat-card-link"
          to={standingsTo}
          state={standingsState}
        >
          <span>Puesto en la temporada</span>
          <strong><ParticipantRankValue rank={rank} /></strong>
          <small>de {leaderboard.length} participantes · Ver clasificación</small>
        </Link>
        <article className="participant-stat-card">
          <span>Puntos de la Copa</span>
          <strong>{formatNumber(participant?.totalPoints ?? 0)}</strong>
        </article>
        <article className="participant-stat-card">
          <span>Rondas con puntos</span>
          <strong>{roundPoints.filter(points => points > 0).length}</strong>
          <small>de {roundPoints.length} rondas registradas</small>
        </article>
      </section>

      <section className="participant-stats-section card" aria-labelledby="participant-rounds-title">
        <div className="participant-stats-section-heading">
          <div>
            <p className="participant-stats-eyebrow">Resultados de temporada</p>
            <h2 id="participant-rounds-title">Puntos de Copa por ronda</h2>
          </div>
        </div>
        {roundPoints.length > 0 ? (
          <div className="table-container participant-stats-table-container">
            <table className="participant-stats-table participant-basic-rounds-table">
              <thead>
                <tr>
                  <th>Ronda</th>
                  <th>Puntos de Copa</th>
                  <th>Total acumulado</th>
                </tr>
              </thead>
              <tbody>
                {roundPoints.map((points, index) => {
                  const accumulatedPoints = roundPoints
                    .slice(0, index + 1)
                    .reduce((total, roundPointsValue) => total + roundPointsValue, 0);
                  return (
                    <tr key={index}>
                      <td>Ronda {index + 1}</td>
                      <td>{formatNumber(points)}</td>
                      <td>{formatNumber(accumulatedPoints)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="participant-stats-empty">No hay puntos por ronda registrados.</p>
        )}
      </section>
    </section>
  );
}
