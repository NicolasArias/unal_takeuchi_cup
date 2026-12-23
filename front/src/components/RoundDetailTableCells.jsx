import { useEffect, useRef, useState } from 'react';

export function AnimatedNumber({ value }) {
  const [displayValue, setDisplayValue] = useState(value);
  const displayValueRef = useRef(value);

  useEffect(() => {
    const startValue = displayValueRef.current;
    if (startValue === value) return undefined;

    let frameId;
    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches ?? false;
    if (prefersReducedMotion) {
      frameId = window.requestAnimationFrame(() => {
        displayValueRef.current = value;
        setDisplayValue(value);
      });
      return () => window.cancelAnimationFrame(frameId);
    }

    const startTime = performance.now();
    const duration = 650;
    const updateValue = currentTime => {
      const progress = Math.min((currentTime - startTime) / duration, 1);
      const easedProgress = 1 - ((1 - progress) ** 3);
      const nextValue = Math.round(
        startValue + ((value - startValue) * easedProgress)
      );
      displayValueRef.current = nextValue;
      setDisplayValue(nextValue);

      if (progress < 1) frameId = window.requestAnimationFrame(updateValue);
    };

    frameId = window.requestAnimationFrame(updateValue);
    return () => window.cancelAnimationFrame(frameId);
  }, [value]);

  return <>{displayValue}</>;
}

export function getParticipantPointTotals(participant) {
  const solvedProblems = participant.solvedProblems ?? [];
  return {
    officialPoints: solvedProblems
      .filter(problem => !problem.upsolved)
      .reduce((total, problem) => total + problem.obtainedScore, 0),
    upsolvingPoints: solvedProblems
      .filter(problem => problem.upsolved)
      .reduce((total, problem) => total + problem.obtainedScore, 0),
  };
}

export function formatElapsedTime(startDate, submissionDate) {
  if (!startDate || !submissionDate) return null;

  const elapsedSeconds = Math.floor(
    (Date.parse(submissionDate) - Date.parse(startDate)) / 1000
  );
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) return null;

  const days = Math.floor(elapsedSeconds / 86_400);
  const hours = Math.floor((elapsedSeconds % 86_400) / 3_600);
  const minutes = Math.floor((elapsedSeconds % 3_600) / 60);
  const seconds = elapsedSeconds % 60;
  const parts = [];

  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (parts.length === 0) parts.push(`${seconds}s`);

  return parts.join(' ');
}
