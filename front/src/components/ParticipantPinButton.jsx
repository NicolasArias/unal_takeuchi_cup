import { isPinnedParticipant } from '../utils/pinnedParticipants';
import usePinnedParticipant from '../hooks/usePinnedParticipant';
import PinnedParticipantIcon from './PinnedParticipantIcon';
import './ParticipantPinButton.css';

export default function ParticipantPinButton({
  seasonSlug,
  username,
  divisionId,
  divisionLabel,
}) {
  const {
    pinnedParticipant,
    storageError,
    togglePinnedParticipant,
  } = usePinnedParticipant(seasonSlug);
  const isPinned = isPinnedParticipant(pinnedParticipant, username, divisionId);
  const label = `${isPinned ? 'Quitar pin de' : 'Fijar'} ${username} en ${divisionLabel}`;

  return (
    <span className="participant-pin-control">
      <button
        type="button"
        className="participant-pin-button"
        aria-label={label}
        aria-pressed={isPinned}
        title={label}
        disabled={Boolean(storageError)}
        onClick={() => togglePinnedParticipant(username, divisionId)}
      >
        <PinnedParticipantIcon decorative />
      </button>
      {storageError && (
        <span className="participant-pin-error" role="alert">
          {storageError}
        </span>
      )}
    </span>
  );
}
