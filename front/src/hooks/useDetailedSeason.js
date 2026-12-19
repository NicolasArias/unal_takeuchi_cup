import { useEffect, useState } from 'react';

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
    const result = {
      detailedData: null,
      exists: false,
      error: null,
    };

    const loadDetailedSeason = async () => {
      try {
        const file = `${encodeURIComponent(seasonSlug)}.json`;
        const response = await fetch(
          `${import.meta.env.BASE_URL}detailed-seasons/${file}?t=${Date.now()}`,
          { cache: 'no-store' }
        );

        if (response.status === 404) return;
        if (!response.ok) {
          throw new Error(`No se pudo cargar ${file} (${response.status}).`);
        }

        const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
        const responseText = await response.text();
        if (contentType.includes('text/html') || responseText.trimStart().startsWith('<')) {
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

        result.detailedData = data;
        result.exists = true;
      } catch (loadError) {
        result.error = loadError instanceof Error
          ? loadError.message
          : 'Error desconocido al cargar el detalle de la temporada.';
      } finally {
        if (isActive) {
          setSeasonResult({
            seasonSlug,
            ...result,
            isLoading: false,
          });
        }
      }
    };

    loadDetailedSeason();

    return () => {
      isActive = false;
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
