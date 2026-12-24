import { useEffect, useState } from 'react';

function isVideoAvailable(video, now) {
  const endDate = Date.parse(video.publicationEndDate);
  return !Number.isFinite(endDate) || now <= endDate;
}

export default function useVideoLibrary() {
  const [result, setResult] = useState({
    videos: [],
    isLoading: true,
    error: null,
  });

  useEffect(() => {
    let isActive = true;

    async function loadVideos() {
      try {
        const indexResponse = await fetch(
          `${import.meta.env.BASE_URL}video-data/index.json?t=${Date.now()}`,
          { cache: 'no-store' }
        );
        if (!indexResponse.ok) {
          throw new Error(`No se pudo cargar el índice de videos (${indexResponse.status}).`);
        }

        const files = await indexResponse.json();
        if (!Array.isArray(files) || !files.every(file => typeof file === 'string')) {
          throw new Error('El índice de videos tiene un formato inválido.');
        }

        const videoLists = await Promise.all(files.map(async file => {
          const response = await fetch(
            `${import.meta.env.BASE_URL}video-data/${encodeURIComponent(file)}?t=${Date.now()}`,
            { cache: 'no-store' }
          );
          if (!response.ok) {
            throw new Error(`No se pudo cargar ${file} (${response.status}).`);
          }
          const videos = await response.json();
          if (!Array.isArray(videos)) {
            throw new Error(`El archivo ${file} no contiene una lista de videos válida.`);
          }
          return videos;
        }));

        const now = Date.now();
        const videos = videoLists.flat()
          .filter(video => (
            video
            && typeof video.id === 'string'
            && typeof video.youtubeId === 'string'
            && isVideoAvailable(video, now)
          ))
          .sort((left, right) => (
            Date.parse(right.submittedAt) - Date.parse(left.submittedAt)
            || right.id.localeCompare(left.id)
          ));

        if (isActive) setResult({ videos, isLoading: false, error: null });
      } catch (loadError) {
        if (isActive) {
          setResult({
            videos: [],
            isLoading: false,
            error: loadError instanceof Error
              ? loadError.message
              : 'No se pudo cargar la biblioteca de videos.',
          });
        }
      }
    }

    loadVideos();
    return () => {
      isActive = false;
    };
  }, []);

  return result;
}
