import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AtCoderContestLink from '../components/AtCoderContestLink';
import TableHeaderHelp from '../components/TableHeaderHelp';
import { getContestLabel, truncateProblemName } from '../utils/participantDisplay';

function formatNumber(value) {
  return new Intl.NumberFormat('es-CO').format(value);
}

function compareValues(left, right, key) {
  if (key === 'contest') return left.stageIndex - right.stageIndex;
  if (key === 'problem') {
    return left.problem.index.localeCompare(right.problem.index, undefined, { numeric: true });
  }
  if (key === 'difficulty') return left.problem.officialScore - right.problem.officialScore;
  if (key === 'rankPoints') return left.bonusPoints - right.bonusPoints;
  return left.projectedRank - right.projectedRank;
}

function SortableHeader({ label, title, sortKey, activeSort, onSort }) {
  const active = activeSort.key === sortKey;
  const direction = active ? activeSort.direction : null;
  return (
    <th aria-sort={direction ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <span className="participant-sortable-header">
        <button
          type="button"
          className="participant-sort-button"
          aria-label={`Ordenar por ${label}`}
          onClick={() => onSort(sortKey)}
        >
          {label}
          <span aria-hidden="true">{direction === 'asc' ? ' ↑' : direction === 'desc' ? ' ↓' : ' ↕'}</span>
        </button>
        {title && <TableHeaderHelp label={label} description={title} />}
      </span>
    </th>
  );
}

function formatRankPointsGap(points, isProjected = false) {
  if (points === 0) return 'Empate en puntos de ranking';
  const prefix1 = isProjected ? 'Tendrías' : 'Tienes';
  const prefix2 = isProjected ? 'Te faltarían' : 'Te faltan';
  return points > 0
    ? `${prefix1} ${formatNumber(points)} pts de ranking más`
    : `${prefix2} ${formatNumber(Math.abs(points))} pts de ranking`;
}

function ParticipantProfileLink({ username, seasonSlug }) {
  return (
    <Link
      className="participant-impact-user-link"
      to={`/${encodeURIComponent(seasonSlug)}/participants/${encodeURIComponent(username)}`}
      title={`Ver perfil de ${username} en esta temporada`}
    >
      {username}
    </Link>
  );
}

function getRankChangeLabel(rankChange, opportunity, seasonSlug) {
  if (rankChange > 0) {
    return `Subirías ${rankChange} puesto${rankChange === 1 ? '' : 's'} en la Copa`;
  }
  if (rankChange < 0) {
    const places = Math.abs(rankChange);
    return `Bajarías ${places} puesto${places === 1 ? '' : 's'} en la Copa`;
  }

  const participantAbove = opportunity.neighborComparisons.find(
    neighbor => neighbor.relativePosition === 'above'
  );
  if (!participantAbove) {
    return `Mantendrías el primer puesto y sumarías ${formatNumber(opportunity.bonusPoints)} pts de ranking.`;
  }

  const { currentRankPointsGap, projectedRankPointsGap, username } = participantAbove;
  if (currentRankPointsGap < 0 && projectedRankPointsGap < 0) {
    const distanceClosed = projectedRankPointsGap - currentRankPointsGap;
    return (
      <>
        Mantendrías tu puesto, pero recortarías {formatNumber(distanceClosed)} pts de ranking
        {' '}para alcanzar a <ParticipantProfileLink username={username} seasonSlug={seasonSlug} />,
        {' '}quien está inmediatamente arriba.
      </>
    );
  }
  if (currentRankPointsGap < 0 && projectedRankPointsGap === 0) {
    return (
      <>
        Mantendrías tu puesto y empatarías en puntos de ranking con{' '}
        <ParticipantProfileLink username={username} seasonSlug={seasonSlug} />,
        {' '}quien está inmediatamente arriba.
      </>
    );
  }
  if (currentRankPointsGap < 0) {
    return (
      <>
        Mantendrías tu puesto y superarías a{' '}
        <ParticipantProfileLink username={username} seasonSlug={seasonSlug} />
        {' '}en puntos de ranking, aunque seguiría arriba en la clasificación de Copa.
      </>
    );
  }

  return (
    <>
      Mantendrías tu puesto y sumarías {formatNumber(opportunity.bonusPoints)} pts de ranking
      {' '}frente a <ParticipantProfileLink username={username} seasonSlug={seasonSlug} />,
      {' '}quien está inmediatamente arriba en la Copa.
    </>
  );
}

function ImpactCell({ opportunity, currentRank, seasonSlug }) {
  const rankChange = currentRank - opportunity.projectedRank;

  return (
    <div className="participant-upsolve-impact">
      <p className="participant-impact-eyebrow">Impacto si resuelves</p>
      <div className="participant-impact-summary">
        <p className="participant-impact-ranking-total">
          <span>Puntos de ranking acumulados</span>
          <strong>
            {formatNumber(opportunity.currentRankPoints)} → {formatNumber(opportunity.projectedRankPoints)}
          </strong>
          <small>+{formatNumber(opportunity.bonusPoints)} al resolver este problema</small>
        </p>
        <div className="participant-impact-rank">
          <span>Puesto en la Copa: actual → estimado</span>
          <strong>#{currentRank} → #{opportunity.projectedRank}</strong>
          <small>{getRankChangeLabel(rankChange, opportunity, seasonSlug)}</small>
        </div>
      </div>
      {opportunity.neighborComparisons.length > 0 && (
        <div className="participant-impact-neighbors">
          <p>Comparación con puestos vecinos</p>
          <ul>
            {opportunity.neighborComparisons.map(neighbor => (
              <li key={neighbor.username}>
                <strong>
                  {neighbor.relativePosition === 'above'
                    ? 'Puesto inmediatamente superior'
                    : 'Puesto inmediatamente inferior'}
                  {': '}
                  <ParticipantProfileLink
                    username={neighbor.username}
                    seasonSlug={seasonSlug}
                  />
                </strong>
                <div>
                  <span>
                    <small>Ahora </small>
                    {formatRankPointsGap(neighbor.currentRankPointsGap)}
                  </span>
                  <span>
                    <small>Si resuelves </small>
                    {formatRankPointsGap(neighbor.projectedRankPointsGap, true)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ProblemLink({ opportunity, problemLabel, shortProblemLabel }) {
  if (!opportunity.stage.url) {
    return (
      <span className="participant-problem-link" title={problemLabel}>
        {shortProblemLabel}
      </span>
    );
  }

  return (
    <a
      className="participant-problem-link"
      href={`${opportunity.stage.url.replace(/\/$/, '')}/tasks/${opportunity.problem.id}`}
      target="_blank"
      rel="noopener noreferrer"
      title={problemLabel}
    >
      {shortProblemLabel}
    </a>
  );
}

function MobileSortControls({ activeSort, onSort }) {
  const sortOptions = [
    ['contest', 'Ronda'],
    ['problem', 'Problema'],
    ['difficulty', 'Puntos ATC'],
    ['rankPoints', 'Δ ranking'],
    ['impact', 'Puesto estimado'],
  ];

  return (
    <div className="participant-mobile-sort-controls">
      <label htmlFor="participant-upsolve-sort">Ordenar por</label>
      <select
        id="participant-upsolve-sort"
        value={activeSort.key}
        onChange={event => onSort(event.target.value)}
      >
        {sortOptions.map(([key, label]) => (
          <option key={key} value={key}>{label}</option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => onSort(activeSort.key)}
        aria-label={`Cambiar a orden ${activeSort.direction === 'asc' ? 'descendente' : 'ascendente'}`}
      >
        {activeSort.direction === 'asc' ? '↑' : '↓'}
      </button>
    </div>
  );
}

export default function UpsolveOpportunitiesTable({ opportunities, currentRank, seasonSlug }) {
  const [activeSort, setActiveSort] = useState({ key: 'contest', direction: 'asc' });
  const sortedOpportunities = useMemo(() => (
    [...opportunities].sort((left, right) => (
      compareValues(left, right, activeSort.key) * (activeSort.direction === 'asc' ? 1 : -1)
      || left.stageIndex - right.stageIndex
    ))
  ), [opportunities, activeSort]);

  const handleSort = key => {
    setActiveSort(current => ({
      key,
      direction: current.key === key
        ? (current.direction === 'asc' ? 'desc' : 'asc')
        : 'asc',
    }));
  };

  return (
    <>
      <div className="table-container participant-stats-table-container participant-upsolve-desktop">
        <table className="participant-stats-table participant-upsolve-table">
          <thead>
            <tr>
              <SortableHeader label="Ronda" sortKey="contest" activeSort={activeSort} onSort={handleSort} />
              <SortableHeader label="Problema" sortKey="problem" activeSort={activeSort} onSort={handleSort} />
              <SortableHeader
                label="Puntos ATC"
                title="Puntos de AtCoder asignados al problema."
                sortKey="difficulty"
                activeSort={activeSort}
                onSort={handleSort}
              />
              <SortableHeader
                label="Δ ranking"
                title="Puntos de ranking adicionales al resolver el problema por upsolving."
                sortKey="rankPoints"
                activeSort={activeSort}
                onSort={handleSort}
              />
              <SortableHeader
                label="Impacto al resolver"
                sortKey="impact"
                activeSort={activeSort}
                onSort={handleSort}
              />
            </tr>
          </thead>
          <tbody>
            {sortedOpportunities.map(opportunity => {
              const problemLabel = `${opportunity.problem.index} · ${opportunity.problem.name ?? ''}`;
              const shortProblemLabel = truncateProblemName(problemLabel);
              return (
                <tr key={`${opportunity.stageIndex}-${opportunity.problem.id}`}>
                  <td>
                    <AtCoderContestLink stage={opportunity.stage}>
                      {getContestLabel(opportunity.stage, opportunity.stageIndex)}
                    </AtCoderContestLink>
                  </td>
                  <td>
                    <ProblemLink
                      opportunity={opportunity}
                      problemLabel={problemLabel}
                      shortProblemLabel={shortProblemLabel}
                    />
                  </td>
                  <td>{formatNumber(opportunity.problem.officialScore)}</td>
                  <td className="participant-impact-rank-points">
                    +{formatNumber(opportunity.bonusPoints)} pts
                  </td>
                  <td>
                    <ImpactCell
                      opportunity={opportunity}
                      currentRank={currentRank}
                      seasonSlug={seasonSlug}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="participant-upsolve-mobile">
        <MobileSortControls activeSort={activeSort} onSort={handleSort} />
        <ul className="participant-mobile-card-list">
          {sortedOpportunities.map(opportunity => {
            const problemLabel = `${opportunity.problem.index} · ${opportunity.problem.name ?? ''}`;
            const shortProblemLabel = truncateProblemName(problemLabel);
            return (
              <li key={`${opportunity.stageIndex}-${opportunity.problem.id}`}>
                <article className="participant-mobile-card participant-upsolve-mobile-card">
                  <div className="participant-upsolve-mobile-title">
                    <AtCoderContestLink stage={opportunity.stage}>
                      {getContestLabel(opportunity.stage, opportunity.stageIndex)}
                    </AtCoderContestLink>
                    <ProblemLink
                      opportunity={opportunity}
                      problemLabel={problemLabel}
                      shortProblemLabel={shortProblemLabel}
                    />
                  </div>
                  <div className="participant-upsolve-mobile-metrics">
                    <p><span>Puntos ATC</span><strong>{formatNumber(opportunity.problem.officialScore)}</strong></p>
                    <p><span>Δ ranking</span><strong>+{formatNumber(opportunity.bonusPoints)} pts</strong></p>
                  </div>
                  <ImpactCell
                    opportunity={opportunity}
                    currentRank={currentRank}
                    seasonSlug={seasonSlug}
                  />
                </article>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
