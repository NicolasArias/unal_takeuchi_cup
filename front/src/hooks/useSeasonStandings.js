import { useEffect, useState } from 'react';

const REFRESH_INTERVAL = 60_000;

export default function useSeasonStandings() {
  const [standingsData, setStandingsData] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isActive = true;
    let isFetching = false;

    const refreshStandings = async () => {
      if (isFetching) return;
      isFetching = true;

      try {
        const cacheBuster = Date.now();
        const indexResponse = await fetch(
          `${import.meta.env.BASE_URL}seasons/index.json?t=${cacheBuster}`,
          { cache: 'no-store' }
        );
        if (!indexResponse.ok) {
          throw new Error(`No se pudo cargar el índice de temporadas (${indexResponse.status}).`);
        }

        const seasonFiles = await indexResponse.json();
        if (!Array.isArray(seasonFiles) || !seasonFiles.every(file => typeof file === 'string')) {
          throw new Error('El índice de temporadas tiene un formato inválido.');
        }

        const entries = await Promise.all(seasonFiles.map(async file => {
          const response = await fetch(
            `${import.meta.env.BASE_URL}seasons/${encodeURIComponent(file)}?t=${Date.now()}`,
            { cache: 'no-store' }
          );
          if (!response.ok) {
            throw new Error(`No se pudo cargar ${file} (${response.status}).`);
          }

          const seasonName = file.replace(/\.json$/, '').replace(/_/g, ' ');
          return [seasonName, await response.json()];
        }));

        if (isActive) {
          setStandingsData(Object.fromEntries(entries));
          setError(null);
        }
      } catch (loadError) {
        if (isActive) {
          setError(loadError instanceof Error ? loadError.message : 'Error desconocido al cargar los resultados.');
        }
      } finally {
        isFetching = false;
        if (isActive) setIsLoading(false);
      }
    };

    refreshStandings();
    const intervalId = window.setInterval(refreshStandings, REFRESH_INTERVAL);
    window.addEventListener('focus', refreshStandings);

    return () => {
      isActive = false;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshStandings);
    };
  }, []);

  return {
    standingsData,
    seasons: Object.keys(standingsData).reverse(),
    isLoading,
    error
  };
}
