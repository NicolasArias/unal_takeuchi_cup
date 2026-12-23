export const PINNED_PARTICIPANTS_STORAGE_KEY = 'copa-takeuchi-pinned-participants-v1';

export function parsePinnedParticipants(serializedValue) {
  if (serializedValue === null) return {};

  const pinnedParticipants = JSON.parse(serializedValue);
  if (
    !pinnedParticipants
    || typeof pinnedParticipants !== 'object'
    || Array.isArray(pinnedParticipants)
    || Object.values(pinnedParticipants).some(pin => (
      !pin
      || typeof pin.username !== 'string'
      || typeof pin.divisionId !== 'string'
    ))
  ) {
    throw new TypeError('Los datos de participantes fijados tienen un formato inválido.');
  }

  return pinnedParticipants;
}

export function isPinnedParticipant(pin, username, divisionId) {
  return Boolean(
    pin
    && typeof pin.username === 'string'
    && typeof pin.divisionId === 'string'
    && typeof username === 'string'
    && typeof divisionId === 'string'
    && pin.username.toLowerCase() === username.toLowerCase()
    && pin.divisionId === divisionId
  );
}

export function completeSelectionWithPin(pin, {
  username,
  divisionId,
  hasUsernameQuery,
  hasDivisionQuery,
}) {
  const completesDivision = Boolean(
    pin
    && typeof pin.username === 'string'
    && typeof pin.divisionId === 'string'
    && hasUsernameQuery
    && !hasDivisionQuery
    && typeof username === 'string'
    && pin.username.toLowerCase() === username.toLowerCase()
  );
  const completesUsername = Boolean(
    pin
    && typeof pin.username === 'string'
    && typeof pin.divisionId === 'string'
    && hasDivisionQuery
    && !hasUsernameQuery
    && divisionId === pin.divisionId
  );

  return {
    username: completesUsername ? pin.username : username,
    divisionId: completesDivision ? pin.divisionId : divisionId,
    completedFromPin: completesUsername || completesDivision,
  };
}

export function togglePinnedParticipant(pinnedParticipants, seasonSlug, username, divisionId) {
  if (![seasonSlug, username, divisionId].every(
    value => typeof value === 'string' && value.length > 0
  )) {
    throw new TypeError('La temporada, el usuario y la división son necesarios para fijar un participante.');
  }

  const nextPinnedParticipants = { ...pinnedParticipants };
  const currentPin = nextPinnedParticipants[seasonSlug];
  if (isPinnedParticipant(currentPin, username, divisionId)) {
    delete nextPinnedParticipants[seasonSlug];
  } else {
    nextPinnedParticipants[seasonSlug] = { username, divisionId };
  }

  return nextPinnedParticipants;
}
