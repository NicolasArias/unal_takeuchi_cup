import { useCallback, useEffect, useState } from 'react';
import {
  PINNED_PARTICIPANTS_STORAGE_KEY,
  parsePinnedParticipants,
  togglePinnedParticipant as togglePinnedRecord,
} from '../utils/pinnedParticipants';

const PINNED_PARTICIPANTS_CHANGE_EVENT = 'copa-takeuchi-pinned-participants-change';

function getStorageError(error) {
  const detail = error instanceof Error ? error.message : 'Error desconocido';
  return `No se pudieron acceder a los participantes fijados: ${detail}`;
}

function readPinnedParticipants() {
  try {
    return {
      pinnedParticipants: parsePinnedParticipants(
        window.localStorage.getItem(PINNED_PARTICIPANTS_STORAGE_KEY)
      ),
      error: null,
    };
  } catch (error) {
    return { pinnedParticipants: {}, error: getStorageError(error) };
  }
}

export default function usePinnedParticipant(seasonSlug) {
  const [storageState, setStorageState] = useState(readPinnedParticipants);

  useEffect(() => {
    const updatePinnedParticipants = event => {
      if (
        event.type === 'storage'
        && event.key !== null
        && event.key !== PINNED_PARTICIPANTS_STORAGE_KEY
      ) {
        return;
      }

      setStorageState(readPinnedParticipants());
    };

    window.addEventListener('storage', updatePinnedParticipants);
    window.addEventListener(
      PINNED_PARTICIPANTS_CHANGE_EVENT,
      updatePinnedParticipants
    );
    return () => {
      window.removeEventListener('storage', updatePinnedParticipants);
      window.removeEventListener(
        PINNED_PARTICIPANTS_CHANGE_EVENT,
        updatePinnedParticipants
      );
    };
  }, []);

  const togglePinnedParticipant = useCallback((username, divisionId) => {
    if (storageState.error) return false;

    let nextPinnedParticipants;
    try {
      const currentState = readPinnedParticipants();
      if (currentState.error) {
        setStorageState(currentState);
        return false;
      }
      nextPinnedParticipants = togglePinnedRecord(
        currentState.pinnedParticipants,
        seasonSlug,
        username,
        divisionId
      );
      window.localStorage.setItem(
        PINNED_PARTICIPANTS_STORAGE_KEY,
        JSON.stringify(nextPinnedParticipants)
      );
    } catch (error) {
      setStorageState({
        ...storageState,
        error: getStorageError(error),
      });
      return false;
    }

    setStorageState({ pinnedParticipants: nextPinnedParticipants, error: null });
    window.dispatchEvent(new Event(PINNED_PARTICIPANTS_CHANGE_EVENT));
    return true;
  }, [seasonSlug, storageState]);

  return {
    pinnedParticipant: storageState.pinnedParticipants[seasonSlug] ?? null,
    storageError: storageState.error,
    togglePinnedParticipant,
  };
}
