import './RoundDetail.css';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import DivisionTabs from '../components/DivisionTabs';
import LiveUpdateStatus from '../components/LiveUpdateStatus';
import RoundDetailTable from '../components/RoundDetailTable';
import { CountdownUnits } from '../components/TournamentCountdown';
import useDetailedSeason from '../hooks/useDetailedSeason';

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
  seasonSlug,
  roundNumber,
  initialCategoryId,
  selectedUsername,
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
          Puntajes de la ronda, resultados oficiales y problemas resueltos mediante upsolving.
        </p>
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
        participants={tableParticipants}
        problems={problems}
        seasonSlug={seasonSlug}
        contestUrl={stage.url}
        contestStartDate={stage.startDate}
        selectedUsername={selectedUsername}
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
  const { detailedData, isLoading, exists, error } = useDetailedSeason(seasonSlug);
  const standingsPath = '/standings';
  const parsedRoundNumber = Number(roundNumber);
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

  const now = Date.now();
  const stageStartTime = Date.parse(stage.startDate);
  const startsInFuture = Number.isFinite(stageStartTime) && stageStartTime > now;
  const firstFutureStageIndex = detailedData.stages.findIndex(candidate => {
    const candidateStartTime = Date.parse(candidate.startDate);
    return Number.isFinite(candidateStartTime) && candidateStartTime > now;
  });
  const previousStage = detailedData.stages[parsedRoundNumber - 2];
  const previousEndTime = previousStage
    ? Date.parse(previousStage.endDate)
    : Number.NaN;
  const previousStageFinished = parsedRoundNumber === 1
    || (Number.isFinite(previousEndTime) && previousEndTime <= now);
  const isNextRound = startsInFuture
    && parsedRoundNumber - 1 === firstFutureStageIndex
    && previousStageFinished
    && stage.status !== 'unannounced';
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

  const initialCategoryId = searchParams.get('category');
  const selectedUsername = searchParams.get('username');
  const animationDemo = searchParams.get('animationDemo') === 'true';
  return (
    <RoundDetailContent
      key={`${seasonSlug}-${parsedRoundNumber}-${initialCategoryId ?? ''}-${animationDemo}`}
      stage={stage}
      seasonSlug={seasonSlug}
      roundNumber={parsedRoundNumber}
      initialCategoryId={initialCategoryId}
      selectedUsername={selectedUsername}
      animationDemo={animationDemo}
    />
  );
}
