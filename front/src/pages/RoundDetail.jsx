import './RoundDetail.css';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import DivisionTabs from '../components/DivisionTabs';
import LiveUpdateStatus from '../components/LiveUpdateStatus';
import RoundDetailTable from '../components/RoundDetailTable';
import { CountdownUnits } from '../components/TournamentCountdown';
import useDetailedSeason from '../hooks/useDetailedSeason';
import usePinnedParticipant from '../hooks/usePinnedParticipant';
import { completeSelectionWithPin } from '../utils/pinnedParticipants';
import { getAvailableNextRoundIndex } from '../utils/roundAvailability';

const EMPTY_PARTICIPANTS = [];

function getStageProblems(stage) {
  if (Array.isArray(stage.problems) && stage.problems.length > 0) {
    return stage.problems;
  }

  const problemsById = new Map();
  for (const division of stage.divisions ?? []) {
    for (const participant of division.participants ?? []) {
      for (const problem of participant.solvedProblems ?? []) {
        if (!problemsById.has(problem.problemId)) {
          problemsById.set(problem.problemId, {
            id: problem.problemId,
            index: problem.problemId.split('_').at(-1)?.toUpperCase() ?? '',
            name: problem.name,
            officialScore: problem.officialScore,
          });
        }
      }
    }
  }

  return [...problemsById.values()].sort((left, right) => (
    left.index.localeCompare(right.index, undefined, { numeric: true })
  ));
}

function getDivisionTabOrder(id) {
  const match = id.match(/^division-(\d+)(-women)?$/);
  return match
    ? Number(match[1]) * 2 + (match[2] ? 1 : 0)
    : Number.MAX_SAFE_INTEGER;
}

function getContestTitle(stage) {
  const match = stage.id?.match(/^abc(\d+)$/i);
  return match ? `ABC ${match[1]}` : stage.name;
}

function createAnimationPreview(participants) {
  return [...participants].reverse().map(participant => {
    const solvedProblems = (participant.solvedProblems ?? []).map(problem => ({
      ...problem,
      obtainedScore: problem.obtainedScore + 17,
    }));

    return {
      ...participant,
      atcoderRank: Number.isFinite(participant.atcoderRank)
        ? participant.atcoderRank + 100
        : null,
      totalPoints: solvedProblems.reduce(
        (total, problem) => total + problem.obtainedScore,
        0
      ),
      cupPoints: participant.cupPoints === 0
        ? 2
        : participant.cupPoints === 25
          ? 24
          : participant.cupPoints + 1,
      solvedProblems,
    };
  });
}

function RoundDetailContent({
  stage,
  upsolvingBonus,
  seasonSlug,
  roundNumber,
  initialCategoryId,
  selectedUsername,
  pinnedDivisionId,
  pinnedParticipant,
  animationDemo,
}) {
  const categories = (stage.divisions ?? [])
    .map(division => ({
      id: division.id,
      label: division.id
        .replace(/^division-/, 'División ')
        .replace(/-women$/, ' mujeres'),
    }))
    .sort((left, right) => (
      getDivisionTabOrder(left.id) - getDivisionTabOrder(right.id)
    ));
  const [selectedCategoryId, setSelectedCategoryId] = useState(() => (
    categories.some(category => category.id === initialCategoryId)
      ? initialCategoryId
      : categories[0]?.id
  ));
  const [showAnimationPreview, setShowAnimationPreview] = useState(animationDemo);
  const [currentTime, setCurrentTime] = useState(Date.now);
  useEffect(() => {
    if (!animationDemo) return undefined;

    const timeoutId = window.setTimeout(
      () => setShowAnimationPreview(false),
      1800
    );
    return () => window.clearTimeout(timeoutId);
  }, [animationDemo]);

  useEffect(() => {
    const startTime = Date.parse(stage.startDate);
    const endTime = Date.parse(stage.endDate);
    if (!Number.isFinite(startTime) && !Number.isFinite(endTime)) return undefined;

    let timeoutId;
    const updateTime = () => {
      const now = Date.now();
      setCurrentTime(now);
      const beforeStart = Number.isFinite(startTime) && now < startTime;
      const beforeEnd = Number.isFinite(endTime) && now < endTime;
      if (beforeStart || beforeEnd) {
        timeoutId = window.setTimeout(updateTime, 1000);
      }
    };

    timeoutId = window.setTimeout(updateTime, 1000);
    return () => window.clearTimeout(timeoutId);
  }, [stage.startDate, stage.endDate]);
  const activeCategory = categories.find(
    category => category.id === selectedCategoryId
  ) ?? categories[0];
  const activeSelectedUsername = pinnedDivisionId
    && activeCategory?.id !== pinnedDivisionId
    ? null
    : selectedUsername;
  const activePinnedUsername = activeCategory?.id === pinnedParticipant?.divisionId
    ? pinnedParticipant.username
    : null;
  const selectedDivision = activeCategory
    ? stage.divisions.find(division => division.id === activeCategory.id)
    : null;
  const actualParticipants = selectedDivision?.participants ?? EMPTY_PARTICIPANTS;
  const tableParticipants = useMemo(() => (
    showAnimationPreview
      ? createAnimationPreview(actualParticipants)
      : actualParticipants
  ), [actualParticipants, showAnimationPreview]);

  if (!activeCategory) {
    return (
      <Navigate
        to="/standings"
        replace
        state={{ notice: 'No hay divisiones disponibles para esta ronda.' }}
      />
    );
  }

  const problems = getStageProblems(stage);
  const startTime = Date.parse(stage.startDate);
  const endTime = Date.parse(stage.endDate);
  const hasStarted = Number.isFinite(startTime) && currentTime >= startTime;
  const hasEnded = Number.isFinite(endTime) && currentTime >= endTime;

  return (
    <section className="round-detail-page">
      <Link to="/standings" className="round-detail-back">
        ← Volver a la clasificación
      </Link>
      <header className="round-detail-header">
        <p className="round-detail-kicker">
          Ronda {roundNumber} · {activeCategory.label}
        </p>
        <h1 className="page-title">{getContestTitle(stage)}</h1>
        <p className="page-subtitle">
          Puntajes de la ronda, resultados oficiales, upsolving y bonificaciones por videos explicativos.
        </p>
        {Number.isInteger(upsolvingBonus) && (
          <p className="page-subtitle">
            Bonificación de upsolving: {upsolvingBonus}% del puntaje ATC por problema,
            redondeada al entero más cercano. Los puntos UPS también incluyen bonificaciones por videos.
          </p>
        )}
        {showAnimationPreview ? (
          <p className="round-detail-animation-preview" role="status">
            Vista previa de animación
          </p>
        ) : (
          <LiveUpdateStatus />
        )}
        {stage.url && (
          <a href={stage.url} target="_blank" rel="noopener noreferrer">
            Ver contest en AtCoder ↗
          </a>
        )}
      </header>
      {!hasStarted && Number.isFinite(startTime) && (
        <section
          className="tournament-countdown tournament-countdown--upcoming card round-detail-countdown-card"
          aria-labelledby="round-detail-countdown-title"
        >
          <p className="tournament-countdown-eyebrow">Próxima ronda</p>
          <h2 id="round-detail-countdown-title">El contest comienza en</h2>
          <CountdownUnits
            remainingMs={Math.max(0, startTime - currentTime)}
            ariaLabel={`Tiempo para el inicio de ${getContestTitle(stage)}`}
          />
          {stage.url && (
            <a
              className="btn btn-primary round-detail-register-button"
              href={`${stage.url.replace(/\/$/, '')}/register`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Inscribirse en AtCoder ↗
            </a>
          )}
        </section>
      )}
      {hasStarted && !hasEnded && Number.isFinite(endTime) && (
        <section
          className="tournament-countdown tournament-countdown--running tournament-countdown--compact card round-detail-countdown-card round-detail-countdown-card--compact"
          aria-labelledby="round-detail-countdown-title"
        >
          <p className="tournament-countdown-eyebrow">Contest en curso</p>
          <h2 id="round-detail-countdown-title">Termina en</h2>
          <CountdownUnits
            remainingMs={Math.max(0, endTime - currentTime)}
            ariaLabel={`Tiempo restante de ${getContestTitle(stage)}`}
          />
        </section>
      )}
      <DivisionTabs
        categories={categories}
        activeCategoryId={activeCategory.id}
        onSelect={setSelectedCategoryId}
      />
      <RoundDetailTable
        key={activeCategory.id}
        participants={tableParticipants}
        problems={problems}
        seasonSlug={seasonSlug}
        contestUrl={stage.url}
        contestStartDate={stage.startDate}
        selectedUsername={activeSelectedUsername}
        pinnedUsername={activePinnedUsername}
        isUpcoming={Number.isFinite(startTime) && !hasStarted}
      />
      {problems.length === 0 && hasStarted && (
        <p className="round-detail-no-problems" role="status">
          Los problemas aparecerán cuando estén disponibles en AtCoder.
        </p>
      )}
    </section>
  );
}

export default function RoundDetail() {
  const { season: seasonSlug, roundNumber } = useParams();
  const [searchParams] = useSearchParams();
  const [now, setNow] = useState(Date.now);
  const { pinnedParticipant, storageError: pinStorageError } = usePinnedParticipant(seasonSlug);
  const { detailedData, isLoading, exists, error } = useDetailedSeason(seasonSlug);
  const standingsPath = '/standings';
  const parsedRoundNumber = Number(roundNumber);
  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  const redirectState = (notice) => ({
    notice,
    season: seasonSlug?.replaceAll('_', ' '),
    division: searchParams.get('category'),
  });

  if (isLoading) {
    return <p role="status">Cargando el detalle de la ronda...</p>;
  }

  if (error) {
    return (
      <Navigate
        to={standingsPath}
        replace
        state={redirectState(
          `No se puede mostrar el detalle de ${seasonSlug?.replaceAll('_', ' ')}: ${error}`
        )}
      />
    );
  }

  if (!exists) {
    return (
      <Navigate
        to={standingsPath}
        replace
        state={redirectState(
          `No se puede mostrar ${seasonSlug?.replaceAll('_', ' ')}: la temporada no existe o no tiene datos detallados disponibles.`
        )}
      />
    );
  }

  if (!Number.isInteger(parsedRoundNumber) || parsedRoundNumber < 1) {
    return (
      <Navigate
        to={standingsPath}
        replace
        state={redirectState('El detalle de esa ronda no está disponible.')}
      />
    );
  }

  const stage = detailedData.stages[parsedRoundNumber - 1];
  if (!stage) {
    return (
      <Navigate
        to={standingsPath}
        replace
        state={redirectState('El detalle de esa ronda no está disponible.')}
      />
    );
  }

  const stageStartTime = Date.parse(stage.startDate);
  const startsInFuture = Number.isFinite(stageStartTime) && stageStartTime > now;
  const isNextRound = startsInFuture
    && parsedRoundNumber - 1 === getAvailableNextRoundIndex(detailedData.stages, now);
  const hasUnknownUpcomingStart = stage.status === 'upcoming'
    && !Number.isFinite(stageStartTime);
  if (
    stage.status === 'unannounced'
    || hasUnknownUpcomingStart
    || (startsInFuture && !isNextRound)
  ) {
    return (
      <Navigate
        to={standingsPath}
        replace
        state={redirectState('Esta ronda todavía no está disponible. Solo se puede acceder a la siguiente ronda cuando haya terminado la anterior.')}
      />
    );
  }

  const hasUsernameQuery = searchParams.has('username');
  const hasDivisionQuery = searchParams.has('category') || searchParams.has('division');
  const hasSelectionQuery = hasUsernameQuery || hasDivisionQuery;
  const pinnedDivisionAvailable = stage.divisions?.some(
    division => division.id === pinnedParticipant?.divisionId
  );
  const compatiblePin = pinnedDivisionAvailable ? pinnedParticipant : null;
  const querySelection = completeSelectionWithPin(compatiblePin, {
    username: searchParams.get('username'),
    divisionId: searchParams.get('category') ?? searchParams.get('division'),
    hasUsernameQuery,
    hasDivisionQuery,
  });
  const shouldUsePin = !hasSelectionQuery
    && Boolean(pinnedParticipant)
    && pinnedDivisionAvailable;
  const initialCategoryId = querySelection.divisionId
    ?? (shouldUsePin ? pinnedParticipant.divisionId : null);
  const selectedUsername = hasSelectionQuery
    ? querySelection.username
    : shouldUsePin
      ? pinnedParticipant.username
      : null;
  const selectedPinDivisionId = (
    shouldUsePin || querySelection.completedFromPin
  ) ? pinnedParticipant.divisionId : null;
  const animationDemo = searchParams.get('animationDemo') === 'true';
  return (
    <>
      {pinStorageError && <p role="alert">{pinStorageError}</p>}
      <RoundDetailContent
        key={`${seasonSlug}-${parsedRoundNumber}-${initialCategoryId ?? ''}-${animationDemo}`}
        stage={stage}
        upsolvingBonus={detailedData.upsolvingBonus}
        seasonSlug={seasonSlug}
        roundNumber={parsedRoundNumber}
        initialCategoryId={initialCategoryId}
        selectedUsername={selectedUsername}
        pinnedDivisionId={selectedPinDivisionId}
        pinnedParticipant={compatiblePin}
        animationDemo={animationDemo}
      />
    </>
  );
}
