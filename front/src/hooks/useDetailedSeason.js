import { useEffect, useState } from 'react';

const REFRESH_INTERVAL = 60_000;

export default function useDetailedSeason(seasonSlug) {
  const [seasonResult, setSeasonResult] = useState({
    seasonSlug: null,
    detailedData: null,
    exists: false,
    error: null,
    isLoading: false,
  });

  useEffect(() => {
    if (!seasonSlug) return undefined;

    let isActive = true;
    let isFetching = false;
    let hasLoaded = false;
    let controller;

    const refreshDetailedSeason = async () => {
      if (isFetching || (hasLoaded && document.visibilityState === 'hidden')) return;
      isFetching = true;
      controller = new AbortController();

      try {
        const file = `${encodeURIComponent(seasonSlug)}.json`;
        const response = await fetch(
          `${import.meta.env.BASE_URL}detailed-seasons/${file}?t=${Date.now()}`,
          { cache: 'no-store', signal: controller.signal }
        );

        if (response.status === 404) {
          if (!hasLoaded && isActive) {
            setSeasonResult({
              seasonSlug,
              detailedData: null,
              exists: false,
              error: null,
              isLoading: false,
            });
          }
          return;
        }
        if (!response.ok) {
          throw new Error(`No se pudo cargar ${file} (${response.status}).`);
        }

        const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
        const responseText = await response.text();
        if (contentType.includes('text/html') || responseText.trimStart().startsWith('<')) {
          if (!hasLoaded && isActive) {
            setSeasonResult({
              seasonSlug,
              detailedData: null,
              exists: false,
              error: null,
              isLoading: false,
            });
          }
          return;
        }

        let data;
        try {
          data = JSON.parse(responseText);
        } catch {
          throw new Error('El archivo detallado de la temporada no contiene JSON válido.');
        }
        if (!Array.isArray(data?.stages)) {
          throw new Error('El archivo detallado de la temporada tiene un formato inválido.');
        }

        const version = data.generatedAt ?? responseText;
        if (isActive) {
          setSeasonResult(previous => (
            previous.seasonSlug === seasonSlug && previous.version === version
              ? previous
              : {
                seasonSlug,
                detailedData: data,
                version,
                exists: true,
                error: null,
                isLoading: false,
              }
          ));
          hasLoaded = true;
        }
      } catch (loadError) {
        if (isActive && !hasLoaded && loadError?.name !== 'AbortError') {
          setSeasonResult({
            seasonSlug,
            detailedData: null,
            exists: false,
            error: loadError instanceof Error
              ? loadError.message
              : 'Error desconocido al cargar el detalle de la temporada.',
            isLoading: false,
          });
        }
      } finally {
        isFetching = false;
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refreshDetailedSeason();
    };

    refreshDetailedSeason();
    const intervalId = window.setInterval(refreshDetailedSeason, REFRESH_INTERVAL);
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      isActive = false;
      controller?.abort();
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [seasonSlug]);

  const isCurrentSeason = seasonResult.seasonSlug === seasonSlug;
  return {
    detailedData: isCurrentSeason ? seasonResult.detailedData : null,
    isLoading: Boolean(seasonSlug) && (
      !isCurrentSeason || seasonResult.isLoading
    ),
    exists: isCurrentSeason && seasonResult.exists,
    error: isCurrentSeason ? seasonResult.error : null,
  };
}
