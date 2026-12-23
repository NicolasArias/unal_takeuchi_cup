import { useEffect, useState } from 'react';

const REFRESH_INTERVAL = 60_000;

async function fetchJson(url, label) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`No se pudo cargar ${label} (${response.status}).`);
  }

  const responseText = await response.text();
  if (responseText.trimStart().startsWith('<')) {
    throw new Error(`${label} no contiene datos JSON.`);
  }

  try {
    return JSON.parse(responseText);
  } catch {
    throw new Error(`${label} no contiene JSON válido.`);
  }
}

async function fetchLatestSeason() {
  const cacheBuster = Date.now();
  const files = await fetchJson(
    `${import.meta.env.BASE_URL}seasons/index.json?t=${cacheBuster}`,
    'el índice de temporadas'
  );
  if (!Array.isArray(files) || !files.every(file => typeof file === 'string')) {
    throw new Error('El índice de temporadas tiene un formato inválido.');
  }

  const latestFile = files.at(-1);
  if (!latestFile) {
    throw new Error('No hay temporadas disponibles para mostrar el calendario.');
  }

  const seasonSlug = latestFile.replace(/\.json$/i, '');
  const detailedData = await fetchJson(
    `${import.meta.env.BASE_URL}detailed-seasons/${encodeURIComponent(seasonSlug)}.json?t=${Date.now()}`,
    `los detalles de ${seasonSlug.replaceAll('_', ' ')}`
  );
  if (
    !Array.isArray(detailedData?.stages)
    || !detailedData.stages.every(stage => stage && typeof stage === 'object')
  ) {
    throw new Error('El archivo detallado de la última temporada tiene un formato inválido.');
  }
  const tournamentEndDate = detailedData.tournamentEndDate ?? null;
  if (
    typeof tournamentEndDate !== 'string'
    || !Number.isFinite(Date.parse(tournamentEndDate))
  ) {
    throw new Error(
      'El archivo detallado de la última temporada no incluye una fecha de finalización válida.'
    );
  }

  return { seasonSlug, stages: detailedData.stages, tournamentEndDate };
}

export function getScheduleStatus(season, now) {
  const tournamentEndTime = Date.parse(season.tournamentEndDate ?? '');
  const registrationOpen = Number.isFinite(tournamentEndTime)
    && now < tournamentEndTime;
  const stages = season.stages
    .map((stage, index) => ({
      ...stage,
      index,
      startTime: Date.parse(stage.startDate),
      endTime: Date.parse(stage.endDate),
    }));
  const previousStage = [...stages].reverse().find(stage => (
    stage.status !== 'unannounced'
    && Number.isFinite(stage.endTime)
    && stage.endTime <= now
  ));
  const previousRoundUrl = previousStage
    ? `/${encodeURIComponent(season.seasonSlug)}/rounds/${previousStage.index + 1}`
    : undefined;

  const runningStage = stages.find(stage => (
    Number.isFinite(stage.startTime)
    && Number.isFinite(stage.endTime)
    && stage.startTime <= now
    && now < stage.endTime
  ));
  if (runningStage) {
    return {
      phase: 'running',
      remainingMs: runningStage.endTime - now,
      stage: runningStage,
      roundUrl: `/${encodeURIComponent(season.seasonSlug)}/rounds/${runningStage.index + 1}`,
      tournamentStarted: true,
      registrationOpen,
    };
  }

  const nextStage = stages.find(stage => (
    stage.status !== 'unannounced'
    && Number.isFinite(stage.startTime)
    && stage.startTime > now
  ));
  if (nextStage) {
    const isFirstRound = nextStage.index === 0;
    return {
      phase: 'upcoming',
      remainingMs: nextStage.startTime - now,
      stage: nextStage,
      isFirstRound,
      roundUrl: `/${encodeURIComponent(season.seasonSlug)}/rounds/${nextStage.index + 1}`,
      previousRoundUrl,
      tournamentStarted: !isFirstRound,
      registrationOpen,
    };
  }

  const unannouncedStage = stages.find(stage => stage.status === 'unannounced');
  if (unannouncedStage && now < tournamentEndTime) {
    return {
      phase: 'unannounced',
      remainingMs: 0,
      stage: unannouncedStage,
      previousRoundUrl,
      tournamentStarted: true,
      registrationOpen,
    };
  }

  if (registrationOpen) {
    return {
      phase: 'upsolving',
      remainingMs: tournamentEndTime - now,
      previousRoundUrl,
      tournamentStarted: true,
      registrationOpen,
    };
  }

  return {
    phase: 'ended',
    remainingMs: 0,
    previousRoundUrl,
    tournamentStarted: true,
    registrationOpen: false,
  };
}

export default function useTournamentCountdown() {
  const [season, setSeason] = useState(null);
  const [currentTime, setCurrentTime] = useState(Date.now);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isActive = true;
    let isFetching = false;

    const refreshSeason = async () => {
      if (isFetching) return;
      isFetching = true;

      try {
        const latestSeason = await fetchLatestSeason();
        if (isActive) {
          setSeason(latestSeason);
          setError(null);
        }
      } catch (loadError) {
        if (isActive) {
          setError(loadError instanceof Error
            ? loadError.message
            : 'Error desconocido al cargar el calendario.');
        }
      } finally {
        isFetching = false;
        if (isActive) setIsLoading(false);
      }
    };

    refreshSeason();
    const refreshInterval = window.setInterval(refreshSeason, REFRESH_INTERVAL);
    const clockInterval = window.setInterval(() => setCurrentTime(Date.now()), 1000);

    return () => {
      isActive = false;
      window.clearInterval(refreshInterval);
      window.clearInterval(clockInterval);
    };
  }, []);

  if (isLoading && !season) {
    return { phase: 'loading', remainingMs: 0, tournamentStarted: false, registrationOpen: false };
  }
  if (error && !season) {
    return {
      phase: 'error',
      remainingMs: 0,
      error,
      tournamentStarted: false,
      registrationOpen: false,
    };
  }

  return {
    ...getScheduleStatus(season, currentTime),
    seasonSlug: season.seasonSlug,
    tournamentEndDate: season.tournamentEndDate,
    error,
    isLoading: false,
  };
}
