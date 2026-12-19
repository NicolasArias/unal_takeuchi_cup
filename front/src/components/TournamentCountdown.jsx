import './TournamentCountdown.css';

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

export default function TournamentCountdown({ phase, remainingMs, compact = false }) {
  const isUpcoming = phase === 'upcoming';
  const isEnded = phase === 'ended';
  const title = isUpcoming
    ? 'El torneo comienza en'
    : isEnded
      ? 'El torneo ya terminó'
      : 'El torneo termina en';

  return (
    <section
      className={`tournament-countdown tournament-countdown--${phase}${compact ? ' tournament-countdown--compact' : ''} card`}
      aria-labelledby="tournament-countdown-title"
    >
      <p className="tournament-countdown-eyebrow">
        {isUpcoming ? 'Próxima competencia' : isEnded ? 'Competencia finalizada' : 'Competencia en curso'}
      </p>
      <h2 id="tournament-countdown-title">{title}</h2>

      {isEnded ? (
        <p className="tournament-countdown-status" role="status">
          Los resultados están consolidados.
        </p>
      ) : (
        <>
          <CountdownUnits
            remainingMs={remainingMs}
            ariaLabel={isUpcoming ? 'Tiempo para el inicio del contest' : 'Tiempo restante del contest'}
          />
          <p className="tournament-countdown-status" role="status">
            {isUpcoming
              ? 'Las inscripciones estarán abiertas hasta que comience la primera ronda.'
              : 'El contest ya está corriendo y las inscripciones están cerradas.'}
          </p>
        </>
      )}
    </section>
  );
}
