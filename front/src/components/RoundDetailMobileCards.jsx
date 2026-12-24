import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ParticipantRankValue } from './ParticipantAchievement';
import PinnedParticipantIcon from './PinnedParticipantIcon';
import TableHeaderHelp from './TableHeaderHelp';
import { AnimatedNumber } from './RoundDetailTableCells';
import {
  formatElapsedTime,
  getParticipantPointTotals,
  getProblemCell,
  getSolvedProblemCount,
} from '../utils/roundDetail';

function MobileProblemDetails({
  participant,
  problem,
  contestStartDate,
  isUpcoming,
}) {
  const solved = getProblemCell(participant, problem);
  const elapsedTime = solved
    ? formatElapsedTime(contestStartDate, solved.submissionDate)
    : null;

  return (
    <li className={solved ? 'round-detail-mobile-problem is-solved' : 'round-detail-mobile-problem'}>
      <div className="round-detail-mobile-problem-info">
        <strong>Problema {problem.index}</strong>
        <span>{problem.name}</span>
        <small>{isUpcoming ? '? pts' : `${problem.officialScore} pts`}</small>
      </div>
      {solved ? (
        <div className="round-detail-mobile-problem-result">
          <span className={solved.upsolved ? 'is-upsolved' : 'is-official'}>
            {solved.upsolved ? 'UP' : 'AC'}
          </span>
          <strong><AnimatedNumber value={solved.obtainedScore} /></strong>
          {solved.videoBonus > 0 && (
            <small className="round-detail-video-bonus">
              Video +<AnimatedNumber value={solved.videoBonus} />
            </small>
          )}
          {elapsedTime && <small>{elapsedTime}</small>}
          {solved.submissionLink && (
            <a
              href={solved.submissionLink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Ver primer Accepted de ${participant.username} para el problema ${problem.index}`}
              title="Ver la primera submission Accepted"
            >
              Ver envío ↗
            </a>
          )}
        </div>
      ) : (
        <span className="round-detail-mobile-unsolved">
          Sin resolver
        </span>
      )}
    </li>
  );
}

export default function RoundDetailMobileCards({
  participants,
  problems,
  seasonSlug,
  contestUrl,
  contestStartDate,
  selectedUsername,
  pinnedUsername = null,
  isUpcoming,
}) {
  const [expandedUsername, setExpandedUsername] = useState(null);
  const selectedSummaryRef = useRef(null);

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
    <div className="round-detail-mobile">
      <ul className="round-detail-mobile-list">
        {participants.map((participant, index) => {
          const isExpanded = expandedUsername === participant.username;
          const isSelected = Boolean(
            selectedUsername
            && participant.username.toLowerCase() === selectedUsername.toLowerCase()
          );
          const isPinned = Boolean(
            pinnedUsername
            && participant.username.toLowerCase() === pinnedUsername.toLowerCase()
          );
          const podiumClass = index < 3 ? `standings-podium-${index + 1}` : '';
          const solvedCount = getSolvedProblemCount(participant, problems);
          const { officialPoints, upsolvingPoints } = getParticipantPointTotals(participant);
          const detailsId = `round-detail-mobile-details-${index}`;
          const hasAtCoderRank = Number.isFinite(participant.atcoderRank);

          return (
            <li key={participant.username}>
              <article className={`round-detail-mobile-card${podiumClass ? ` ${podiumClass}` : ''}${isSelected ? ' is-selected' : ''}`}>
                <div className="round-detail-mobile-summary">
                  <button
                    ref={isSelected ? selectedSummaryRef : null}
                    type="button"
                    className="round-detail-mobile-summary-toggle"
                    aria-expanded={isExpanded}
                    aria-controls={detailsId}
                    aria-label={`${isExpanded ? 'Ocultar' : 'Mostrar'} resultados de ${participant.username}`}
                    onClick={() => setExpandedUsername(
                      current => current === participant.username
                        ? null
                        : participant.username
                    )}
                  >
                    <span className="round-detail-mobile-summary-heading">
                      <ParticipantRankValue rank={index + 1}>
                        {index + 1}
                      </ParticipantRankValue>
                      <strong>
                        {participant.username}
                        {isPinned && <PinnedParticipantIcon />}
                      </strong>
                      <span className="round-detail-mobile-toggle" aria-hidden="true">
                        {isExpanded ? '−' : '+'}
                      </span>
                    </span>
                  </button>
                  <span className="round-detail-mobile-summary-stats">
                    <span>
                      <small>Resueltos</small>
                      <strong>
                        {solvedCount} / {problems.length || '—'}
                        <TableHeaderHelp
                          label="Problemas resueltos"
                          description="Cantidad de problemas de esta ronda aceptados por el participante, durante el contest o mediante upsolving."
                        />
                      </strong>
                    </span>
                    <span>
                      <small>Puntos Copa</small>
                      <strong>
                        {participant.cupPoints}
                        <TableHeaderHelp
                          label="Puntos de Copa"
                          description="Puntos asignados según la posición final del participante en esta división."
                        />
                      </strong>
                    </span>
                    <span>
                      <small>Pts. ranking</small>
                      <strong>
                        {participant.totalPoints}
                        <TableHeaderHelp
                          label="Puntos de ranking"
                          description="Puntaje de desempeño: puntos ATC más bonos por upsolving y videos explicativos."
                        />
                      </strong>
                    </span>
                  </span>
                </div>
                <div
                  id={detailsId}
                  className="round-detail-mobile-details"
                  hidden={!isExpanded}
                >
                  {isExpanded && (
                    <>
                      <div className="round-detail-mobile-profile-links">
                        <Link
                          to={`/${encodeURIComponent(seasonSlug)}/participants/${encodeURIComponent(participant.username)}`}
                        >
                          Ver perfil de participante
                        </Link>
                        {hasAtCoderRank && contestUrl && (
                          <a
                            href={`${contestUrl.replace(/\/$/, '')}/standings?watching=${encodeURIComponent(participant.username)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Puesto AtCoder #{participant.atcoderRank} ↗
                          </a>
                        )}
                      </div>
                      <div className="round-detail-mobile-score-grid">
                        <p>
                          <span>Puntos de ranking</span>
                          <strong>
                            <AnimatedNumber value={participant.totalPoints} />
                            <TableHeaderHelp
                              label="Puntos de ranking"
                              description="Puntaje de desempeño: puntos ATC más bonificaciones por upsolving y videos explicativos. Se utiliza para ordenar a los participantes."
                            />
                          </strong>
                        </p>
                        <p>
                          <span>Puntos ATC</span>
                          <strong>
                            <AnimatedNumber value={officialPoints} />
                            <TableHeaderHelp
                              label="Puntos ATC"
                              description="Suma de los puntos obtenidos por problemas aceptados durante el contest oficial."
                            />
                          </strong>
                        </p>
                        <p>
                          <span>Puntos UPS</span>
                          <strong>
                            <AnimatedNumber value={upsolvingPoints} />
                            <TableHeaderHelp
                              label="Puntos UPS"
                              description="Suma de las bonificaciones por upsolving y por publicar videos explicativos aprobados."
                            />
                          </strong>
                        </p>
                        <p>
                          <span>Puntos de Copa</span>
                          <strong>
                            <AnimatedNumber value={participant.cupPoints} />
                            <TableHeaderHelp
                              label="Puntos de Copa"
                              description="Puntos asignados según la posición final del participante en esta división. Se acumulan para determinar la clasificación general."
                            />
                          </strong>
                        </p>
                      </div>
                      <ul className="round-detail-mobile-problems">
                        {problems.map(problem => (
                          <MobileProblemDetails
                            key={problem.id}
                            participant={participant}
                            problem={problem}
                            contestStartDate={contestStartDate}
                            isUpcoming={isUpcoming}
                          />
                        ))}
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
