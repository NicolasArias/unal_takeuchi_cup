import './StandingsPodium.css';
import './RoundDetailTable.css';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ParticipantRankValue } from './ParticipantAchievement';
import PinnedParticipantIcon from './PinnedParticipantIcon';
import RoundDetailMobileCards from './RoundDetailMobileCards';
import { AnimatedNumber } from './RoundDetailTableCells';
import {
  formatElapsedTime,
  getParticipantPointTotals,
} from '../utils/roundDetail';
import TableHeaderHelp from './TableHeaderHelp';
import { getProblemCell } from '../utils/roundDetail';

export default function RoundDetailTable({
  participants,
  problems,
  seasonSlug,
  contestUrl,
  contestStartDate,
  selectedUsername,
  pinnedUsername = null,
  isUpcoming = false,
}) {
  const selectedRowRef = useRef(null);
  const tableBodyRef = useRef(null);
  const previousRowPositionsRef = useRef(new Map());
  const displayedProblems = isUpcoming
    ? 'ABCDEFG'.split('').map(index => (
      problems.find(problem => problem.index.toUpperCase() === index) ?? {
        id: `upcoming-${index}`,
        index,
        name: `Problem ${index}`,
        officialScore: null,
      }
    ))
    : problems;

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
  }, [selectedUsername]);

  useLayoutEffect(() => {
    const rows = [...(tableBodyRef.current?.rows ?? [])];
    const previousPositions = previousRowPositionsRef.current;
    const currentPositions = new Map(
      rows.map(row => [row.dataset.username, row.getBoundingClientRect().top])
    );
    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches ?? false;

    if (previousPositions.size > 0 && !prefersReducedMotion) {
      rows.forEach(row => {
        const previousTop = previousPositions.get(row.dataset.username);
        const currentTop = currentPositions.get(row.dataset.username);
        const offset = previousTop - currentTop;
        if (previousTop === undefined || Math.abs(offset) < 1) return;

        row.animate(
          [
            { transform: `translateY(${offset}px)` },
            { transform: 'translateY(0)' },
          ],
          {
            duration: 520,
            easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          }
        );
      });
    }

    previousRowPositionsRef.current = currentPositions;
  }, [participants]);

  return (
    <div className="table-container round-detail-table-container">
      <table className="round-detail-table round-detail-desktop">
        <thead>
          <tr>
            <th
              className="rank-column"
            >
              <span className="round-detail-header-label">
                #
                <TableHeaderHelp
                  label="Posición"
                  description="Posición final del participante en esta división."
                />
              </span>
            </th>
            <th>
              <span className="round-detail-header-label">
                ATC #
                <TableHeaderHelp
                  label="Puesto AtCoder"
                  description="Puesto obtenido en el ranking oficial de AtCoder. Haz clic para abrir el ranking del contest."
                />
              </span>
            </th>
            <th>
              <span className="round-detail-header-label">
                Participant
                <TableHeaderHelp
                  label="Participante"
                  description="Nombre de usuario de AtCoder del participante."
                />
              </span>
            </th>
            <th>
              <span className="round-detail-header-label">
                Cup points
                <TableHeaderHelp
                  label="Puntos de Copa"
                  description="Puntos de la Copa asignados según la posición final en esta división."
                />
              </span>
            </th>
            <th>
              <span className="round-detail-header-label">
                Rank points
                <TableHeaderHelp
                  label="Puntos de ranking"
                  description="Puntaje de desempeño: puntos ATC más bonos por upsolving y videos explicativos."
                />
              </span>
            </th>
            <th>
              <span className="round-detail-header-label">
                ATC points
                <TableHeaderHelp
                  label="Puntos ATC"
                  description="Suma de los puntos obtenidos por problemas aceptados durante el contest oficial."
                />
              </span>
            </th>
            <th>
              <span className="round-detail-header-label">
                UPS points
                <TableHeaderHelp
                  label="Puntos UPS"
                  description="Suma de las bonificaciones por upsolving y por publicar videos explicativos aprobados."
                />
              </span>
            </th>
            {displayedProblems.map(problem => (
              <th
                key={problem.id}
                className="round-detail-problem-heading"
              >
                <span className="round-detail-header-label">
                  <span>{problem.index}</span>
                  <TableHeaderHelp
                    label={`Problema ${problem.index}`}
                    description={isUpcoming
                      ? `${problem.name}. Puntaje aún no publicado.`
                      : `${problem.name}. Puntaje original de AtCoder: ${problem.officialScore} puntos. La celda indica si se resolvió durante el contest o mediante upsolving, los puntos obtenidos y el tiempo hasta el primer Accepted.`}
                  />
                </span>
                <small>{isUpcoming ? '? pts' : `${problem.officialScore} pts`}</small>
              </th>
            ))}
          </tr>
        </thead>
        <tbody ref={tableBodyRef}>
          {participants.map((participant, index) => {
            const hasAtCoderRank = Number.isFinite(participant.atcoderRank);
            const isSelected = Boolean(
              selectedUsername
              && participant.username.toLowerCase() === selectedUsername.toLowerCase()
            );
            const isPinned = Boolean(
              pinnedUsername
              && participant.username.toLowerCase() === pinnedUsername.toLowerCase()
            );
            const { officialPoints, upsolvingPoints } = getParticipantPointTotals(participant);

            return (
              <tr
                key={participant.username}
                ref={isSelected ? selectedRowRef : null}
                data-username={participant.username}
                className={isSelected ? 'round-detail-selected-row' : undefined}
              >
                <td className="round-detail-position">
                  <ParticipantRankValue rank={index + 1}>
                    <AnimatedNumber value={index + 1} />
                  </ParticipantRankValue>
                </td>
                <td>
                  {!hasAtCoderRank ? (
                    '—'
                  ) : !contestUrl ? (
                    <AnimatedNumber value={participant.atcoderRank} />
                  ) : (
                    <a
                      href={`${contestUrl.replace(/\/$/, '')}/standings?watching=${encodeURIComponent(participant.username)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`View ${participant.username}'s AtCoder standings rank`}
                      title="Ver puesto en el ranking oficial de AtCoder"
                    >
                      <AnimatedNumber value={participant.atcoderRank} />
                    </a>
                  )}
                </td>
                <td className="round-detail-participant">
                  <Link
                    to={`/${encodeURIComponent(seasonSlug)}/participants/${encodeURIComponent(participant.username)}`}
                    title="Ver estadísticas del participante en esta temporada"
                    aria-label={`Ver detalle de ${participant.username}`}
                  >
                    {participant.username}
                  </Link>
                  <a
                    className="round-detail-atcoder-profile-link"
                    href={`https://atcoder.jp/users/${encodeURIComponent(participant.username)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Ver perfil de AtCoder de ${participant.username}`}
                    title="Ver perfil en AtCoder"
                  >
                    ↗
                  </a>
                  {isPinned && <PinnedParticipantIcon />}
                </td>
                <td className="round-detail-cup-points">
                  <AnimatedNumber value={participant.cupPoints} />
                </td>
                <td><AnimatedNumber value={participant.totalPoints} /></td>
                <td><AnimatedNumber value={officialPoints} /></td>
                <td><AnimatedNumber value={upsolvingPoints} /></td>
                {displayedProblems.map(problem => {
                  const solved = getProblemCell(participant, problem);
                  if (!solved) {
                    return <td key={problem.id} className="round-detail-unsolved">—</td>;
                  }
                  const elapsedTime = formatElapsedTime(
                    contestStartDate,
                    solved.submissionDate
                  );

                  return (
                    <td key={problem.id} className="round-detail-solved">
                      <span
                        className={solved.upsolved ? 'is-upsolved' : 'is-official'}
                        title={solved.upsolved ? 'Resuelto mediante upsolving' : 'Resuelto durante el contest'}
                      >
                        {solved.upsolved ? 'UP' : 'AC'}
                      </span>
                      <strong><AnimatedNumber value={solved.obtainedScore} /></strong>
                      {solved.videoBonus > 0 && (
                        <small className="round-detail-video-bonus">
                          Video +<AnimatedNumber value={solved.videoBonus} />
                        </small>
                      )}
                      {elapsedTime && (
                        <small
                          className="round-detail-solve-time"
                          aria-label={`Time from contest start to first accepted submission: ${elapsedTime}`}
                          title="Tiempo transcurrido desde el inicio del contest hasta el primer Accepted"
                        >
                          {elapsedTime}
                        </small>
                      )}
                      {solved.submissionLink && (
                        <a
                          className="round-detail-submission-link"
                          href={solved.submissionLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${participant.username}'s first accepted submission for problem ${problem.index}`}
                          title="Ver la primera submission Accepted"
                        >
                          ↗
                        </a>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <RoundDetailMobileCards
        participants={participants}
        problems={displayedProblems}
        seasonSlug={seasonSlug}
        contestUrl={contestUrl}
        contestStartDate={contestStartDate}
        selectedUsername={selectedUsername}
        pinnedUsername={pinnedUsername}
        isUpcoming={isUpcoming}
      />
    </div>
  );
}
