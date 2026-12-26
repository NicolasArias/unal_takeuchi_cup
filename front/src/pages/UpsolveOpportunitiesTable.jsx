import { useMemo, useState } from 'react';
import AtCoderContestLink from '../components/AtCoderContestLink';
import ParticipantImpact from '../components/ParticipantImpact';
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
  const [expandedMobileOpportunityKey, setExpandedMobileOpportunityKey] = useState(null);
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
                    <ParticipantImpact
                      opportunity={opportunity}
                      currentRank={currentRank}
                      seasonSlug={seasonSlug}
                      title="Impacto si resuelves"
                      bonusDescription="al resolver este problema"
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
            const opportunityKey = `${opportunity.stageIndex}-${opportunity.problem.id}`;
            const problemLabel = `${opportunity.problem.index} · ${opportunity.problem.name ?? ''}`;
            const shortProblemLabel = truncateProblemName(problemLabel);
            return (
              <li key={opportunityKey}>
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
                  <ParticipantImpact
                    opportunity={opportunity}
                    currentRank={currentRank}
                    seasonSlug={seasonSlug}
                    title="Impacto si resuelves"
                    bonusDescription="al resolver este problema"
                    expanded={expandedMobileOpportunityKey === opportunityKey}
                    onExpandedChange={expanded => setExpandedMobileOpportunityKey(
                      expanded ? opportunityKey : null
                    )}
                    scrollToToggleOnExpand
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
