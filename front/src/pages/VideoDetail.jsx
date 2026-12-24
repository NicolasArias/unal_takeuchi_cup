import './Videos.css';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import VideoCard from '../components/VideoCard';
import useVideoLibrary from '../hooks/useVideoLibrary';

function formatSubmissionDate(value) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return 'Fecha no disponible';
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(timestamp));
}

export default function VideoDetail() {
  const { videoId } = useParams();
  const { videos, isLoading, error } = useVideoLibrary();
  const [shareStatus, setShareStatus] = useState('');
  const video = videos.find(item => item.id === videoId);

  async function shareVideo() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareStatus('Enlace copiado.');
    } catch {
      setShareStatus('No se pudo copiar el enlace. Puedes copiarlo desde la barra de direcciones.');
    }
  }

  if (isLoading) {
    return <p className="videos-message" role="status">Cargando explicación...</p>;
  }
  if (error) {
    return <p className="videos-message videos-error" role="alert">{error}</p>;
  }
  if (!video) {
    return (
      <section className="video-detail-page">
        <p className="videos-message">No encontramos este video o ya no está disponible.</p>
        <Link className="videos-back-link" to="/videos">← Ver soluciones en video</Link>
      </section>
    );
  }

  const relatedVideos = videos.filter(item => (
    item.id !== video.id
    && item.contestId === video.contestId
    && item.problemId === video.problemId
  ));
  const modeLabel = video.mode === 'upsolving'
    ? 'Resuelto mediante upsolving'
    : 'Resuelto durante el contest';

  return (
    <article className="video-detail-page">
      <Link className="videos-back-link" to="/videos">← Biblioteca de soluciones</Link>
      <header className="video-detail-header">
        <p className="videos-eyebrow">{video.contestId.toUpperCase()}</p>
        <h1>{video.problemName} <span>{video.problemIndex}</span></h1>
        <p>
          Explicado por{' '}
          <Link to={`/${encodeURIComponent(video.seasonSlug)}/participants/${encodeURIComponent(video.handle)}`}>
            {video.handle}
          </Link>
          {' · División '}{video.division}
        </p>
        <span className={`video-mode video-mode-${video.mode}`}>{modeLabel}</span>
      </header>

      <div className="video-player-wrap">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtubeId)}`}
          title={`Solución de ${video.problemName} por ${video.handle}`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
      <p className="video-player-note">
        Si no puedes reproducir el video, puede haber sido eliminado, configurado como privado
        o tener la inserción deshabilitada.
      </p>

      <section className="video-information card" aria-labelledby="video-information-title">
        <div className="video-information-heading">
          <div>
            <p className="videos-eyebrow">Detalles de la explicación</p>
            <h2 id="video-information-title">Información</h2>
          </div>
          <button type="button" className="video-share-button" onClick={shareVideo}>
            Compartir explicación
          </button>
        </div>
        {shareStatus && <p className="video-share-status" role="status">{shareStatus}</p>}
        <dl className="video-information-list">
          <div>
            <dt>Participante</dt>
            <dd>
              <Link to={`/${encodeURIComponent(video.seasonSlug)}/participants/${encodeURIComponent(video.handle)}`}>
                {video.handle}
              </Link>
            </dd>
          </div>
          <div><dt>Contest</dt><dd>{video.contestId.toUpperCase()}</dd></div>
          <div><dt>Problema</dt><dd>{video.problemName} ({video.problemIndex})</dd></div>
          <div><dt>Modalidad</dt><dd>{modeLabel}</dd></div>
          <div>
            <dt>Bonificación por video</dt>
            <dd>+{video.bonusPercent}% del puntaje original ({video.bonusPoints} puntos de desempeño)</dd>
          </div>
          <div><dt>Publicado</dt><dd>{formatSubmissionDate(video.submittedAt)}</dd></div>
        </dl>
        <p className="video-bonus-note">
          La bonificación se suma al puntaje de desempeño de la ronda; no son puntos directos de la Copa.
        </p>
        {video.description && <p className="video-description">{video.description}</p>}
        <div className="video-information-links">
          {video.submissionLink && (
            <a href={video.submissionLink} target="_blank" rel="noopener noreferrer">
              Ver código de la solución en AtCoder ↗
            </a>
          )}
          <a href={video.problemUrl} target="_blank" rel="noopener noreferrer">
            Abrir problema en AtCoder ↗
          </a>
        </div>
      </section>

      {relatedVideos.length > 0 && (
        <section className="video-related" aria-labelledby="video-related-title">
          <h2 id="video-related-title">Otras explicaciones de este problema</h2>
          <div className="videos-grid videos-grid-related">
            {relatedVideos.map(item => <VideoCard key={item.id} video={item} compact />)}
          </div>
        </section>
      )}
    </article>
  );
}
