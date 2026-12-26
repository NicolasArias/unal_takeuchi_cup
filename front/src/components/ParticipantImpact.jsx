import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

function formatNumber(value) {
  return new Intl.NumberFormat('es-CO').format(value);
}

function formatRankPointsGap(points, isProjected = false) {
  if (points === 0) return 'Empate en puntos de ranking de la ronda';
  const prefix1 = isProjected ? 'Tendrías' : 'Tienes';
  const prefix2 = isProjected ? 'Te faltarían' : 'Te faltan';
  return points > 0
    ? `${prefix1} ${formatNumber(points)} pts más en la ronda`
    : `${prefix2} ${formatNumber(Math.abs(points))} pts en la ronda`;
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

function getRoundRankChangeLabel(rankChange, opportunity, seasonSlug) {
  if (opportunity.currentRoundRank === null) {
    return `Entrarías al ranking de la ronda en el puesto #${opportunity.projectedRoundRank}`;
  }
  if (rankChange > 0) {
    return `Subirías ${rankChange} puesto${rankChange === 1 ? '' : 's'} en esta ronda`;
  }
  if (rankChange < 0) {
    const places = Math.abs(rankChange);
    return `Bajarías ${places} puesto${places === 1 ? '' : 's'} en esta ronda`;
  }

  const participantAbove = opportunity.neighborComparisons.find(
    neighbor => neighbor.relativePosition === 'above'
  );
  if (!participantAbove) {
    return `Mantendrías el primer puesto de la ronda y sumarías ${formatNumber(opportunity.bonusPoints)} pts.`;
  }

  const {
    currentRoundRankPointsGap,
    projectedRoundRankPointsGap,
    username,
  } = participantAbove;
  if (currentRoundRankPointsGap < 0 && projectedRoundRankPointsGap < 0) {
    const distanceClosed = projectedRoundRankPointsGap - currentRoundRankPointsGap;
    return (
      <>
        Mantendrías tu puesto, pero recortarías {formatNumber(distanceClosed)} pts de ranking
        {' '}de esta ronda para alcanzar a{' '}
        <ParticipantProfileLink username={username} seasonSlug={seasonSlug} />, quien está
        {' '}inmediatamente arriba.
      </>
    );
  }
  if (currentRoundRankPointsGap < 0 && projectedRoundRankPointsGap === 0) {
    return (
      <>
        Mantendrías tu puesto y empatarías en puntos de ranking con{' '}
        <ParticipantProfileLink username={username} seasonSlug={seasonSlug} />,
        {' '}quien está inmediatamente arriba en esta ronda.
      </>
    );
  }
  if (currentRoundRankPointsGap < 0) {
    return (
      <>
        Mantendrías tu puesto y superarías a{' '}
        <ParticipantProfileLink username={username} seasonSlug={seasonSlug} />
        {' '}en puntos de ranking de esta ronda, aunque seguiría arriba por el desempate.
      </>
    );
  }

  return (
    <>
      Mantendrías tu puesto en la ronda y sumarías {formatNumber(opportunity.bonusPoints)} pts
      {' '}frente a <ParticipantProfileLink username={username} seasonSlug={seasonSlug} />,
      {' '}quien está inmediatamente arriba.
    </>
  );
}

function getCupRankChangeLabel(rankChange) {
  if (rankChange > 0) {
    return `Subirías ${rankChange} puesto${rankChange === 1 ? '' : 's'} en la Copa`;
  }
  if (rankChange < 0) {
    const places = Math.abs(rankChange);
    return `Bajarías ${places} puesto${places === 1 ? '' : 's'} en la Copa`;
  }
  return 'Mantendrías tu puesto en la Copa';
}

export default function ParticipantImpact({
  opportunity,
  currentRank,
  seasonSlug,
  title,
  bonusDescription,
  expanded,
  onExpandedChange,
  scrollToToggleOnExpand = false,
}) {
  const [localExpanded, setLocalExpanded] = useState(false);
  const isExpanded = expanded ?? localExpanded;
  const detailsId = useId();
  const toggleButtonRef = useRef(null);
  const roundRankChange = opportunity.currentRoundRank === null
    ? null
    : opportunity.currentRoundRank - opportunity.projectedRoundRank;
  const cupRankChange = currentRank - opportunity.projectedRank;

  useEffect(() => {
    if (!isExpanded || !scrollToToggleOnExpand) return;

    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches ?? false;
    toggleButtonRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  }, [isExpanded, scrollToToggleOnExpand]);

  return (
    <div className="participant-impact">
      <p className="participant-impact-eyebrow">{title}</p>
      <div className="participant-impact-summary">
        <p className="participant-impact-ranking-total">
          <span>Puntos de ranking en la ronda</span>
          <strong>
            {formatNumber(opportunity.currentRoundRankPoints)}
            {' '}→ {formatNumber(opportunity.projectedRoundRankPoints)}
          </strong>
          <small>+{formatNumber(opportunity.bonusPoints)} {bonusDescription}</small>
        </p>
      </div>
      <button
        ref={toggleButtonRef}
        type="button"
        className="participant-impact-toggle"
        aria-expanded={isExpanded}
        aria-controls={detailsId}
        onClick={() => {
          const nextExpanded = !isExpanded;
          if (onExpandedChange) {
            onExpandedChange(nextExpanded);
          } else {
            setLocalExpanded(nextExpanded);
          }
        }}
      >
        <span>{isExpanded ? 'Ocultar detalles' : 'Ver detalles del impacto'}</span>
        <span aria-hidden="true">{isExpanded ? '−' : '+'}</span>
      </button>
      <div
        id={detailsId}
        className="participant-impact-details"
        hidden={!isExpanded}
      >
        {isExpanded && (
          <>
            <div className="participant-impact-rank-details">
              <div className="participant-impact-rank">
                <span>Puesto en la ronda</span>
                <strong>
                  {opportunity.currentRoundRank === null
                    ? 'Sin puesto'
                    : `#${opportunity.currentRoundRank}`}
                  {' '}→ #{opportunity.projectedRoundRank}
                </strong>
                <small>{getRoundRankChangeLabel(roundRankChange, opportunity, seasonSlug)}</small>
              </div>
              <div className="participant-impact-rank">
                <span>Puesto en la Copa</span>
                <strong>#{currentRank} → #{opportunity.projectedRank}</strong>
                <small>{getCupRankChangeLabel(cupRankChange)}</small>
              </div>
            </div>
            {opportunity.neighborComparisons.length > 0 && (
              <div className="participant-impact-neighbors">
                <p>Comparación con puestos vecinos de la ronda</p>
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
                          {formatRankPointsGap(neighbor.currentRoundRankPointsGap)}
                        </span>
                        <span>
                          <small>Si recibes el bono </small>
                          {formatRankPointsGap(neighbor.projectedRoundRankPointsGap, true)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
