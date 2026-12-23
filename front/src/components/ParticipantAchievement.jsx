import './ParticipantAchievement.css';

const achievementCopy = {
  1: {
    heading: division => `¡Primer lugar en ${division}!`,
    message: 'Tu esfuerzo y constancia están dando frutos. Sigue así: cada reto es una oportunidad para crecer.',
  },
  2: {
    heading: division => `¡Segundo lugar en ${division}!`,
    message: 'Vas muy cerca de la cima. Sigue practicando y confiando en tu proceso: tu esfuerzo ya se nota.',
  },
  3: {
    heading: division => `¡Tercer lugar en ${division}!`,
    message: 'Estás entre los tres mejores. Sigue resolviendo problemas y avanzando: todavía puedes llegar más lejos.',
  },
};

function CrownIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="m3 7 5 4 4-7 4 7 5-4-2 12H5L3 7Zm3.7 10h10.6l.6-3.8-2.8 2.2-3.1-5.3-3.1 5.3-2.8-2.2.6 3.8Z" />
    </svg>
  );
}

function MedalIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="8.5" />
      <path d="m12 7 1.5 3.2 3.5.4-2.6 2.3.7 3.4-3.1-1.7-3.1 1.7.7-3.4L7 10.6l3.5-.4L12 7Z" />
    </svg>
  );
}

export function ParticipantRankValue({ rank, children }) {
  const rankLabel = {
    1: 'first',
    2: 'second',
    3: 'third',
  }[rank];

  return (
    <span className={`participant-rank-value${rankLabel ? ` is-${rankLabel}` : ''}`}>
      {rank === 1 && <CrownIcon />}
      <span>{children ?? `#${rank}`}</span>
    </span>
  );
}

export default function ParticipantAchievement({ rank, divisionLabel }) {
  const copy = achievementCopy[rank];
  if (!copy) return null;

  return (
    <aside
      className={`participant-achievement card participant-achievement--rank-${rank}`}
      role="status"
    >
      <span className="participant-achievement-icon" aria-hidden="true">
        {rank === 1 ? <CrownIcon /> : <MedalIcon />}
      </span>
      <div className="participant-achievement-copy">
        <p className="participant-achievement-eyebrow">¡Felicitaciones!</p>
        <h2>{copy.heading(divisionLabel)}</h2>
        <p>{copy.message}</p>
      </div>
    </aside>
  );
}
