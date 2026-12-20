import './ScoringSimulation.css';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import ScoringSimulationView from './ScoringSimulationView';
import {
  calculateStandings,
  getStageDescription,
  initialStandings,
  participants,
  stages,
} from './scoringSimulationData';
import { calculateUpsolvingBonus } from '../utils/upsolving';

export default function ScoringSimulation({ upsolvingBonus }) {
  const [currentStageIndex, setCurrentStageIndex] = useState(0);
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia('(max-width: 760px)').matches,
  );
  const [mobileView, setMobileView] = useState('explanation');
  const participantElements = useRef(new Map());
  const previousPositions = useRef(new Map());
  const progressRef = useRef(null);
  const currentStage = stages[currentStageIndex];
  const showsResults = !isMobile || mobileView === 'results';
  const standingsStage = showsResults
    ? currentStage
    : stages[Math.max(currentStageIndex - 1, 0)];
  const standings = useMemo(
    () => calculateStandings(standingsStage.anaSolvedProblems, upsolvingBonus),
    [standingsStage, upsolvingBonus],
  );
  const initialById = useMemo(
    () => new Map(initialStandings.map((participant) => [participant.id, participant])),
    [],
  );
  const solvedProblem = currentStage.problemSolved
    ? participants
      .find((participant) => participant.id === 'ana')
      .upsolvingProblems.find((problem) => problem.id === currentStage.problemSolved)
    : null;
  const solvedBonus = solvedProblem
    ? calculateUpsolvingBonus(solvedProblem.originalPoints, upsolvingBonus)
    : 0;
  const currentStageDescription = getStageDescription(currentStage, upsolvingBonus);
  const changedPositions = showsResults && currentStageIndex === 2
    ? standings.filter((participant) => initialById.get(participant.id).position !== participant.position)
    : [];
  const hasHighlight = (participantId, field) => currentStage.highlights?.[participantId]?.includes(field) ?? false;
  const isInitialStage = currentStageIndex === 0;
  const cupPointsChangeLabel = isInitialStage
    ? 'Asignados'
    : currentStage.isFinal
      ? 'Consolidados'
      : currentStage.showAllocationChange
        ? 'Reasignados'
        : 'Actualizados';

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 760px)');
    const handleViewportChange = (event) => {
      setIsMobile(event.matches);
    };

    mediaQuery.addEventListener('change', handleViewportChange);
    return () => mediaQuery.removeEventListener('change', handleViewportChange);
  }, []);

  const scrollToProgress = () => {
    if (!isMobile) return;

    window.requestAnimationFrame(() => {
      progressRef.current?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start',
      });
    });
  };

  useLayoutEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nextPositions = new Map();
    const movedElements = [];

    standings.forEach((participant) => {
      const element = participantElements.current.get(participant.id);
      if (!element) return;

      const currentTop = element.getBoundingClientRect().top;
      const previousTop = previousPositions.current.get(participant.id);
      nextPositions.set(participant.id, currentTop);

      if (reduceMotion || isMobile || previousTop === undefined) return;

      const deltaY = previousTop - currentTop;
      if (deltaY !== 0) {
        element.style.transition = 'none';
        element.style.transform = `translateY(${deltaY}px)`;
        movedElements.push(element);
      }
    });

    previousPositions.current = nextPositions;
    if (movedElements.length === 0) return undefined;

    movedElements[0].getBoundingClientRect();
    const frameId = window.requestAnimationFrame(() => {
      movedElements.forEach((element) => {
        element.style.transition = '';
        element.style.transform = '';
      });
    });

    return () => {
      window.cancelAnimationFrame(frameId);
      movedElements.forEach((element) => {
        element.style.transition = '';
        element.style.transform = '';
      });
    };
  }, [isMobile, standings]);

  const goToStage = (stageIndex) => {
    setCurrentStageIndex(stageIndex);
    setMobileView('explanation');
    scrollToProgress();
  };

  const goToPreviousView = () => {
    if (isMobile && mobileView === 'results') {
      setMobileView('explanation');
      scrollToProgress();
      return;
    }

    if (currentStageIndex > 0) {
      setCurrentStageIndex(currentStageIndex - 1);
      setMobileView(isMobile ? 'results' : 'explanation');
      scrollToProgress();
    }
  };

  const goToNextView = () => {
    if (isMobile && mobileView === 'explanation') {
      setMobileView('results');
      scrollToProgress();
      return;
    }

    if (currentStageIndex < stages.length - 1) {
      setCurrentStageIndex(currentStageIndex + 1);
      setMobileView('explanation');
      scrollToProgress();
    }
  };

  const previousDisabled = currentStageIndex === 0
    && (!isMobile || mobileView === 'explanation');
  const nextDisabled = currentStageIndex === stages.length - 1
    && (!isMobile || mobileView === 'results');
  const nextButtonLabel = isMobile
    ? mobileView === 'explanation'
      ? 'Ver resultados'
      : currentStageIndex === stages.length - 1
        ? 'Fin'
        : 'Siguiente paso'
    : 'Siguiente';
  const previousButtonLabel = isMobile
    ? mobileView === 'results'
      ? 'Ver explicación'
      : 'Resultado anterior'
    : 'Anterior';

  return (
    <ScoringSimulationView
      upsolvingBonus={upsolvingBonus}
      isMobile={isMobile}
      mobileView={mobileView}
      currentStageIndex={currentStageIndex}
      currentStage={currentStage}
      currentStageDescription={currentStageDescription}
      stages={stages}
      standings={standings}
      initialById={initialById}
      solvedProblem={solvedProblem}
      solvedBonus={solvedBonus}
      changedPositions={changedPositions}
      hasHighlight={hasHighlight}
      isInitialStage={isInitialStage}
      cupPointsChangeLabel={cupPointsChangeLabel}
      progressRef={progressRef}
      participantElements={participantElements}
      goToStage={goToStage}
      goToPreviousView={goToPreviousView}
      goToNextView={goToNextView}
      previousDisabled={previousDisabled}
      nextDisabled={nextDisabled}
      nextButtonLabel={nextButtonLabel}
      previousButtonLabel={previousButtonLabel}
    />
  );
}
