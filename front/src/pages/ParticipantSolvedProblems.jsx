import { useState } from 'react';
import { Link } from 'react-router-dom';
import AtCoderContestLink from '../components/AtCoderContestLink';
import ParticipantImpact from '../components/ParticipantImpact';
import { VIDEO_SUBMISSION_FORM_URL } from '../config/videoSubmissions';
import { getContestLabel, truncateProblemName } from '../utils/participantDisplay';

function formatNumber(value) {
  return new Intl.NumberFormat('es-CO').format(value);
}

function formatDate(value) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return '—';

  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(timestamp));
}

function SolveProblemLink({ solve }) {
  const problemCode = solve.problemId.split('_').at(-1)?.toUpperCase();
  const content = (
    <>
      <strong>{problemCode}</strong>
      <span className="participant-problem-name" title={solve.name ?? ''}>
        {truncateProblemName(solve.name)}
      </span>
    </>
  );

  return solve.submissionLink ? (
    <a
      className="participant-solve-problem-link"
      href={solve.submissionLink}
      target="_blank"
      rel="noopener noreferrer"
    >
      {content}
    </a>
  ) : (
    <span className="participant-solve-problem-link">{content}</span>
  );
}

function VideoBonusImpact({
  solve,
  opportunity,
  submissionOpen,
  seasonSlug,
  expanded,
  onExpandedChange,
  scrollToToggleOnExpand,
}) {
  if (hasVideoSubmission(solve)) {
    return (
      <p className="participant-video-impact participant-video-impact-earned">
        Bono aprobado y sumado al desempeño.
      </p>
    );
  }
  if (!submissionOpen) {
    return <p className="participant-video-impact">El período para enviar videos ya terminó.</p>;
  }
  if (!opportunity) {
    return <p className="participant-video-impact">No hay una proyección disponible para este problema.</p>;
  }

  return (
    <ParticipantImpact
      opportunity={opportunity}
      currentRank={opportunity.currentRank}
      seasonSlug={seasonSlug}
      title="Impacto si envías el video"
      bonusDescription="si se aprueba el video"
      expanded={expanded}
      onExpandedChange={onExpandedChange}
      scrollToToggleOnExpand={scrollToToggleOnExpand}
    />
  );
}

function UploadVideoLink({ solve }) {
  const problemCode = solve.problemId.split('_').at(-1)?.toUpperCase();
  return (
    <a
      className="participant-video-submit-link"
      href={VIDEO_SUBMISSION_FORM_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Enviar una explicación en video para el problema ${problemCode}`}
    >
      Enviar video ↗
    </a>
  );
}

function VideoBonusCell({
  solve,
  opportunity,
  submissionOpen,
  seasonSlug,
  expanded,
  onExpandedChange,
  scrollToToggleOnExpand,
}) {
  const hasVideoBonus = solve.videoBonus > 0;
  const videoSubmitted = hasVideoSubmission(solve);
  return (
    <div className="participant-video-bonus-cell">
      <strong className={videoSubmitted ? 'participant-video-bonus-earned' : ''}>
        {hasVideoBonus
          ? `+${formatNumber(solve.videoBonus)} (${solve.videoBonusPercent}%)`
          : videoSubmitted ? 'Video aprobado' : 'Sin bono aprobado'}
      </strong>
      <VideoBonusImpact
        solve={solve}
        opportunity={opportunity}
        submissionOpen={submissionOpen}
        seasonSlug={seasonSlug}
        expanded={expanded}
        onExpandedChange={onExpandedChange}
        scrollToToggleOnExpand={scrollToToggleOnExpand}
      />
      {!videoSubmitted && submissionOpen && <UploadVideoLink solve={solve} />}
    </div>
  );
}

function hasVideoSubmission(solve) {
  return Boolean(solve.videoBonusSubmissionDate || solve.videoBonus > 0);
}

function getOpportunityMap(opportunities) {
  return new Map(opportunities.map(opportunity => (
    [`${opportunity.stageIndex}-${opportunity.problem.problemId}`, opportunity]
  )));
}

export default function ParticipantSolvedProblems({
  solvedProblems,
  videoBonusOpportunities,
  videoSubmissionOpen,
  seasonSlug,
}) {
  const [expandedMobileProblemKey, setExpandedMobileProblemKey] = useState(null);
  const opportunitiesByProblem = getOpportunityMap(videoBonusOpportunities);

  return (
    <section
      id="participant-solves-section"
      className="participant-stats-section card"
      aria-labelledby="participant-solves-title"
    >
      <div className="participant-stats-section-heading">
        <div>
          <p className="participant-stats-eyebrow">Actividad</p>
          <h2 id="participant-solves-title">Problemas resueltos</h2>
        </div>
        <p>
          ATC: puntos del contest. UPS: puntos de upsolving más bonificaciones por videos.
          El video solo suma después de un AC y de la aprobación organizadora.
        </p>
      </div>
      {solvedProblems.length > 0 ? (
        <>
          <div className="table-container participant-stats-table-container participant-solves-desktop">
            <table className="participant-stats-table">
              <thead>
                <tr>
                  <th>Ronda</th>
                  <th>Problema</th>
                  <th>Tipo</th>
                  <th>Puntos de desempeño</th>
                  <th>Bonificación por video</th>
                  <th>Fecha de resolución</th>
                </tr>
              </thead>
              <tbody>
                {solvedProblems.map(solve => {
                  const problemKey = `${solve.stageIndex}-${solve.problemId}`;
                  const opportunity = opportunitiesByProblem.get(problemKey);
                  const videoSubmitted = hasVideoSubmission(solve);
                  return (
                    <tr
                      key={problemKey}
                      className={videoSubmitted ? 'participant-solve-row-video' : ''}
                    >
                      <td>
                        <AtCoderContestLink stage={solve.stage}>
                          {getContestLabel(solve.stage, solve.stageIndex)}
                        </AtCoderContestLink>
                      </td>
                      <td className="participant-problem-cell">
                        <SolveProblemLink solve={solve} />
                      </td>
                      <td>
                        <span className={solve.upsolved
                          ? 'participant-solve-upsolved'
                          : 'participant-solve-official'}
                        >
                          {solve.upsolved ? 'UP' : 'ATC'}
                        </span>
                      </td>
                      <td>{formatNumber(solve.obtainedScore)}</td>
                      <td>
                        <VideoBonusCell
                          solve={solve}
                          opportunity={opportunity}
                          submissionOpen={videoSubmissionOpen}
                          seasonSlug={seasonSlug}
                        />
                      </td>
                      <td>
                        <time dateTime={solve.submissionDate} title={solve.submissionDate}>
                          {formatDate(solve.submissionDate)}
                        </time>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="participant-mobile-card-list participant-solves-mobile">
            {solvedProblems.map(solve => {
              const problemKey = `${solve.stageIndex}-${solve.problemId}`;
              const opportunity = opportunitiesByProblem.get(problemKey);
              const videoSubmitted = hasVideoSubmission(solve);
              return (
                <li key={problemKey}>
                  <article
                    className={videoSubmitted
                      ? 'participant-mobile-card participant-solve-mobile-card participant-solve-mobile-card-video'
                      : 'participant-mobile-card participant-solve-mobile-card'}
                  >
                    <div className="participant-solve-mobile-header">
                      <AtCoderContestLink stage={solve.stage}>
                        {getContestLabel(solve.stage, solve.stageIndex)}
                      </AtCoderContestLink>
                      <span className={solve.upsolved
                        ? 'participant-solve-upsolved'
                        : 'participant-solve-official'}
                      >
                        {solve.upsolved ? 'UP' : 'ATC'}
                      </span>
                    </div>
                    <SolveProblemLink solve={solve} />
                    <div className="participant-solve-mobile-metrics">
                      <p>
                        <span>Puntos de desempeño</span>
                        <strong>{formatNumber(solve.obtainedScore)}</strong>
                      </p>
                      <p>
                        <span>Resuelto</span>
                        <time dateTime={solve.submissionDate} title={solve.submissionDate}>
                          {formatDate(solve.submissionDate)}
                        </time>
                      </p>
                    </div>
                    <VideoBonusCell
                      solve={solve}
                      opportunity={opportunity}
                      submissionOpen={videoSubmissionOpen}
                      seasonSlug={seasonSlug}
                      expanded={expandedMobileProblemKey === problemKey}
                      onExpandedChange={expanded => setExpandedMobileProblemKey(
                        expanded ? problemKey : null
                      )}
                      scrollToToggleOnExpand
                    />
                  </article>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p className="participant-stats-empty">
          Aún no hay problemas registrados para este participante.
        </p>
      )}
    </section>
  );
}
