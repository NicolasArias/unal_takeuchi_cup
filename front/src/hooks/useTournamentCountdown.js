import { useEffect, useState } from 'react';
import { TOURNAMENT_END, TOURNAMENT_START } from '../config/tournament';

function getTournamentStatus() {
  const now = Date.now();
  const startTime = TOURNAMENT_START.getTime();
  const endTime = TOURNAMENT_END.getTime();

  if (now < startTime) {
    return { phase: 'upcoming', remainingMs: startTime - now };
  }

  if (now < endTime) {
    return { phase: 'running', remainingMs: endTime - now };
  }

  return { phase: 'ended', remainingMs: 0 };
}

export default function useTournamentCountdown() {
  const [status, setStatus] = useState(getTournamentStatus);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setStatus(getTournamentStatus());
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, []);

  return status;
}
