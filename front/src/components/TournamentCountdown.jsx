import './TournamentCountdown.css';
import { Link } from 'react-router-dom';

const timeUnits = [
  { key: 'days', label: 'Días', divisor: 86400 },
  { key: 'hours', label: 'Horas', divisor: 3600 },
  { key: 'minutes', label: 'Minutos', divisor: 60 },
  { key: 'seconds', label: 'Segundos', divisor: 1 }
];

function getTimeValues(remainingMs) {
  let totalSeconds = Math.ceil(remainingMs / 1000);

  return timeUnits.map(({ key, label, divisor }) => {
    const value = Math.floor(totalSeconds / divisor);
    totalSeconds %= divisor;

    return { key, label, value };
  });
}

export function CountdownUnits({ remainingMs, ariaLabel }) {
  return (
    <div
      className="tournament-countdown-units"
      role="timer"
      aria-label={ariaLabel}
    >
      {getTimeValues(remainingMs).map(({ key, label, value }) => (
        <div className="tournament-countdown-unit" key={key}>
          <span className="tournament-countdown-value">{String(value).padStart(2, '0')}</span>
          <span className="tournament-countdown-label">{label}</span>
        </div>
      ))}
    </div>
  );
}

export default function TournamentCountdown({
  phase,
  remainingMs,
  compact = false,
  error,
  stage,
  roundUrl,
  previousRoundUrl,
  isFirstRound,
}) {
  if (phase === 'loading') {
    return (
      <section className="tournament-countdown card" role="status">
        <p className="tournament-countdown-eyebrow">Calendario de la Copa</p>
        <h2>Cargando próxima competencia...</h2>
      </section>
    );
  }

  if (phase === 'error') {
    return (
      <section className="tournament-countdown card" role="alert">
        <p className="tournament-countdown-eyebrow">Calendario no disponible</p>
        <h2>No se pudo cargar el calendario de la Copa</h2>
        <p className="tournament-countdown-status">{error}</p>
      </section>
    );
  }

  const isUpcoming = phase === 'upcoming';
  const isRunning = phase === 'running';
  const isUpsolving = phase === 'upsolving';
  const isUnannounced = phase === 'unannounced';
  const isEnded = phase === 'ended';
  let title = 'El torneo ya terminó';
  let eyebrow = 'Competencia finalizada';
  let timerLabel = 'Tiempo restante para finalizar el upsolving';
  if (isUpcoming) {
    title = isFirstRound ? 'El torneo comienza en' : 'La próxima ronda comienza en';
    eyebrow = isFirstRound ? 'Inicio de la Copa' : 'Próxima ronda';
    timerLabel = isFirstRound
      ? 'Tiempo para el inicio del torneo'
      : 'Tiempo para la próxima ronda';
  } else if (isRunning) {
    title = 'El contest termina en';
    eyebrow = 'Contest en curso';
    timerLabel = 'Tiempo restante del contest';
  } else if (isUpsolving) {
    title = 'El upsolving termina en';
    eyebrow = 'Ronda de upsolving';
  } else if (isUnannounced) {
    title = 'La próxima ronda aún no tiene fecha';
    eyebrow = 'Calendario por actualizar';
  }

  return (
    <section
      className={`tournament-countdown tournament-countdown--${phase}${compact ? ' tournament-countdown--compact' : ''} card`}
      aria-labelledby="tournament-countdown-title"
    >
      <p className="tournament-countdown-eyebrow">{eyebrow}</p>
      <h2 id="tournament-countdown-title">{title}</h2>

      {isEnded || isUnannounced ? (
        <p className="tournament-countdown-status" role="status">
          {isEnded
            ? 'La Copa terminó. Consulta los resultados finales en la clasificación.'
            : `${stage?.name ?? 'La próxima ronda'} aún no tiene una fecha publicada por AtCoder.`}
        </p>
      ) : (
        <>
          <CountdownUnits
            remainingMs={remainingMs}
            ariaLabel={timerLabel}
          />
          <p className="tournament-countdown-status" role="status">
            {isUpcoming
              ? isFirstRound
                ? 'Las inscripciones estarán abiertas hasta el inicio de la primera ronda.'
                : `${stage?.name ?? 'La ronda'} es la siguiente del calendario.`
              : isRunning
                ? `${stage?.name ?? 'El contest'} está en curso. Consulta la tabla provisional en vivo.`
                : 'Las rondas terminaron. Puedes seguir haciendo upsolving hasta la fecha límite.'}
          </p>
        </>
      )}
      {(roundUrl || (previousRoundUrl && !isRunning) || isEnded) && (
        <div className="tournament-countdown-actions">
          {previousRoundUrl && !isRunning && (
            <Link
              className="btn btn-secondary tournament-countdown-action"
              to={previousRoundUrl}
            >
              Ver ronda anterior
            </Link>
          )}
          {roundUrl && (
            <Link
              className={`btn ${isRunning ? 'btn-secondary' : 'btn-primary'} tournament-countdown-action`}
              to={roundUrl}
            >
              {isRunning ? 'Ver scoreboard en vivo' : 'Ver próxima ronda'}
            </Link>
          )}
          {isEnded && (
            <Link className="btn btn-secondary tournament-countdown-action" to="/standings">
              Ver resultados
            </Link>
          )}
        </div>
      )}
      {error && (
        <p className="tournament-countdown-refresh-error" role="status">
          No se pudo actualizar el calendario: {error}
        </p>
      )}
    </section>
  );
}
