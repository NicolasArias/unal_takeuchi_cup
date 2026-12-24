import './Videos.css';
import { useMemo, useState } from 'react';
import VideoCard from '../components/VideoCard';
import { VIDEO_SUBMISSION_FORM_URL } from '../config/videoSubmissions';
import useVideoLibrary from '../hooks/useVideoLibrary';

export default function Videos() {
  const { videos, isLoading, error } = useVideoLibrary();
  const [contest, setContest] = useState('');
  const [participant, setParticipant] = useState('');
  const [problem, setProblem] = useState('');
  const [mode, setMode] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilterCount = [contest, participant, problem, mode].filter(Boolean).length;

  const contests = useMemo(() => [...new Set(videos.map(video => video.contestId))], [videos]);
  const participants = useMemo(() => (
    [...new Set(videos.map(video => video.handle))]
      .sort((left, right) => left.localeCompare(right, 'en'))
  ), [videos]);
  const problems = useMemo(() => (
    [...new Map(videos.map(video => [
      video.problemId,
      { id: video.problemId, label: `${video.problemIndex}. ${video.problemName}` },
    ])).values()].sort((left, right) => left.label.localeCompare(right.label, 'es'))
  ), [videos]);
  const filteredVideos = videos.filter(video => (
    (!contest || video.contestId === contest)
    && (!participant || video.handle === participant)
    && (!problem || video.problemId === problem)
    && (!mode || video.mode === mode)
  ));

  return (
    <section className="videos-page">
      <header className="videos-header">
        <p className="videos-eyebrow">Aprender en comunidad</p>
        <h1 className="page-title">Soluciones en video</h1>
        <p className="page-subtitle">
          Aprende de los enfoques compartidos por la comunidad.{' '}
          <a
            className="videos-submit-link"
            href={VIDEO_SUBMISSION_FORM_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Comparte tu explicación ↗
          </a>
        </p>
      </header>

      <button
        type="button"
        className="videos-filter-toggle"
        aria-controls="videos-filters"
        aria-expanded={filtersOpen}
        onClick={() => setFiltersOpen(open => !open)}
      >
        {filtersOpen ? 'Ocultar filtros' : `Filtros${activeFilterCount ? ` (${activeFilterCount})` : ''}`}
        <span aria-hidden="true">{filtersOpen ? '−' : '+'}</span>
      </button>
      <section
        id="videos-filters"
        className={`videos-filters${filtersOpen ? ' videos-filters-open' : ''}`}
        aria-label="Filtros de videos"
      >
        <label>
          Contest
          <select value={contest} onChange={event => setContest(event.target.value)}>
            <option value="">Todos los contests</option>
            {contests.map(item => (
              <option key={item} value={item}>{item.toUpperCase()}</option>
            ))}
          </select>
        </label>
        <label>
          Participante
          <select value={participant} onChange={event => setParticipant(event.target.value)}>
            <option value="">Todos los participantes</option>
            {participants.map(handle => (
              <option key={handle} value={handle}>{handle}</option>
            ))}
          </select>
        </label>
        <label>
          Problema
          <select value={problem} onChange={event => setProblem(event.target.value)}>
            <option value="">Todos los problemas</option>
            {problems.map(item => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
        </label>
        <label>
          Modalidad
          <select value={mode} onChange={event => setMode(event.target.value)}>
            <option value="">Todas las modalidades</option>
            <option value="contest">Resuelto en contest</option>
            <option value="upsolving">Resuelto por upsolving</option>
          </select>
        </label>
      </section>

      {isLoading ? (
        <p className="videos-message" role="status">Cargando videos aprobados...</p>
      ) : error ? (
        <p className="videos-message videos-error" role="alert">{error}</p>
      ) : filteredVideos.length > 0 ? (
        <>
          <p className="videos-results-count">
            {filteredVideos.length} {filteredVideos.length === 1 ? 'explicación' : 'explicaciones'}
            {' · ordenadas de la más reciente a la más antigua'}
          </p>
          <div className="videos-grid">
            {filteredVideos.map(video => <VideoCard key={video.id} video={video} />)}
          </div>
        </>
      ) : (
        <p className="videos-message">
          {videos.length
            ? 'No hay explicaciones que coincidan con esos filtros.'
            : 'Aún no hay explicaciones aprobadas para publicar.'}
        </p>
      )}
    </section>
  );
}
