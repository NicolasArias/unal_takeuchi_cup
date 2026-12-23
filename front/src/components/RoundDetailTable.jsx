import './RoundDetailTable.css';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ParticipantRankValue } from './ParticipantAchievement';
import TableHeaderHelp from './TableHeaderHelp';

function AnimatedNumber({ value }) {
  const [displayValue, setDisplayValue] = useState(value);
  const displayValueRef = useRef(value);

  useEffect(() => {
    const startValue = displayValueRef.current;
    if (startValue === value) return undefined;

    let frameId;
    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches ?? false;
    if (prefersReducedMotion) {
      frameId = window.requestAnimationFrame(() => {
        displayValueRef.current = value;
        setDisplayValue(value);
      });
      return () => window.cancelAnimationFrame(frameId);
    }

    const startTime = performance.now();
    const duration = 650;
    const updateValue = currentTime => {
      const progress = Math.min((currentTime - startTime) / duration, 1);
      const easedProgress = 1 - ((1 - progress) ** 3);
      const nextValue = Math.round(
        startValue + ((value - startValue) * easedProgress)
      );
      displayValueRef.current = nextValue;
      setDisplayValue(nextValue);

      if (progress < 1) frameId = window.requestAnimationFrame(updateValue);
    };

    frameId = window.requestAnimationFrame(updateValue);
    return () => window.cancelAnimationFrame(frameId);
  }, [value]);

  return <>{displayValue}</>;
}

function getProblemCell(participant, problem) {
  return participant.solvedProblems?.find(solved => (
    solved.problemId === problem.id
  ));
}

function formatElapsedTime(startDate, submissionDate) {
  if (!startDate || !submissionDate) return null;

  const elapsedSeconds = Math.floor(
    (Date.parse(submissionDate) - Date.parse(startDate)) / 1000
  );
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) return null;

  const days = Math.floor(elapsedSeconds / 86_400);
  const hours = Math.floor((elapsedSeconds % 86_400) / 3_600);
  const minutes = Math.floor((elapsedSeconds % 3_600) / 60);
  const seconds = elapsedSeconds % 60;
  const parts = [];

  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (parts.length === 0) parts.push(`${seconds}s`);

  return parts.join(' ');
}

export default function RoundDetailTable({
  participants,
  problems,
  seasonSlug,
  contestUrl,
  contestStartDate,
  selectedUsername,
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
      <table className="round-detail-table">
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
                  description="Puntaje de desempeño de la ronda: puntos de AtCoder más puntos de upsolving."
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
                  description="Suma de las bonificaciones obtenidas por resolver problemas después del contest."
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
            const officialPoints = (participant.solvedProblems ?? [])
              .filter(problem => !problem.upsolved)
              .reduce((total, problem) => total + problem.obtainedScore, 0);
            const upsolvingPoints = (participant.solvedProblems ?? [])
              .filter(problem => problem.upsolved)
              .reduce((total, problem) => total + problem.obtainedScore, 0);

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
    </div>
  );
}
