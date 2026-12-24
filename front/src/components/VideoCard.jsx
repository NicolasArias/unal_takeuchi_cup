import '../pages/Videos.css';
import { Link } from 'react-router-dom';

function getModeLabel(mode) {
  return mode === 'upsolving' ? 'Resuelto por upsolving' : 'Resuelto en contest';
}

export default function VideoCard({ video, compact = false }) {
  return (
    <article className={`video-card${compact ? ' video-card-compact' : ''}`}>
      <Link
        className="video-card-thumbnail"
        to={`/videos/${encodeURIComponent(video.id)}`}
        aria-label={`Ver explicación de ${video.problemName}, ${video.contestId}`}
      >
        <img
          src={`https://i.ytimg.com/vi/${encodeURIComponent(video.youtubeId)}/hqdefault.jpg`}
          alt=""
          loading="lazy"
        />
        <span className="video-card-play" aria-hidden="true">▶</span>
      </Link>
      <div className="video-card-content">
        <div className="video-card-heading">
          <Link
            className="video-card-problem"
            to={`/videos/${encodeURIComponent(video.id)}`}
          >
            {video.problemName} <span>{video.problemIndex}</span>
          </Link>
          <span className="video-card-contest">{video.contestId.toUpperCase()}</span>
        </div>
        <p className="video-card-author">
          <Link
            to={`/${encodeURIComponent(video.seasonSlug)}/participants/${encodeURIComponent(video.handle)}`}
          >
            {video.participantName || video.handle}
          </Link>
          <span> · División {video.division}</span>
        </p>
        <div className="video-card-meta">
          <span className={`video-mode video-mode-${video.mode}`}>
            {getModeLabel(video.mode)}
          </span>
          <span className="video-card-bonus">+{video.bonusPercent}% desempeño</span>
        </div>
      </div>
    </article>
  );
}
