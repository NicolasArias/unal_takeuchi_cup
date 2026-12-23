import './PinnedParticipantIcon.css';

export default function PinnedParticipantIcon({ decorative = false }) {
  return (
    <span
      className="pinned-participant-icon"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Participante fijado'}
      aria-hidden={decorative ? 'true' : undefined}
      title={decorative ? undefined : 'Participante fijado'}
    >
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="m15.5 3.5 5 5-4 1-3 3-3-3 1-4 4-2Z" />
        <path d="m12.5 12.5-8 8" />
      </svg>
    </span>
  );
}
