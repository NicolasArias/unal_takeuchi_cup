import './ScoringSimulation.css';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

const UPSOLVING_RATE = 0.2;
const POINTS_BY_POSITION = [25, 20];

const participants = [
  {
    id: 'ana',
    name: 'Ana',
    contestPoints: 300,
    upsolvingProblems: [
      { id: 'D', originalPoints: 400 },
      { id: 'F', originalPoints: 300 },
    ],
  },
  {
    id: 'carlos',
    name: 'Carlos',
    contestPoints: 400,
    upsolvingProblems: [],
  },
];

const stages = [
  {
    id: 'contest-finished',
    label: 'Fin del contest',
    shortLabel: 'Fin',
    title: 'Finaliza el contest',
    description: 'Los problemas resueltos durante el contest otorgan el 100 % de sus Puntos de AtCoder. Sin upsolving, el puntaje de desempeño inicial es igual a esos puntos.',
    anaSolvedProblems: 0,
    highlights: {
      ana: ['atcoder', 'performance', 'cupPoints'],
      carlos: ['atcoder', 'performance', 'cupPoints'],
    },
  },
  {
    id: 'ana-solves-d',
    label: 'Upsolving D',
    shortLabel: 'D',
    title: 'Ana resuelve el problema D',
    description: 'Después del contest, Ana obtiene Accepted en el problema D. La bonificación corresponde al 20 % de su valor original de 400 puntos.',
    anaSolvedProblems: 1,
    problemSolved: 'D',
    highlights: {
      ana: ['bonus', 'performance'],
    },
  },
  {
    id: 'ana-solves-f',
    label: 'Upsolving F',
    shortLabel: 'F',
    title: 'Ana resuelve también el problema F',
    description: 'Ana obtiene Accepted también en el problema F. Su bonificación se suma a la obtenida por D; en los resultados verás cómo afecta el ranking.',
    anaSolvedProblems: 2,
    problemSolved: 'F',
    highlights: {
      ana: ['bonus', 'performance', 'rank', 'cupPoints'],
      carlos: ['rank', 'cupPoints'],
    },
  },
  {
    id: 'cup-points-update',
    label: 'Puntos de la Copa',
    shortLabel: 'Copa',
    title: 'Se recalculan los Puntos de la Copa',
    description: 'La posición actual determina una nueva asignación de Puntos de la Copa. La asignación anterior se reemplaza, no se suma a la nueva.',
    anaSolvedProblems: 2,
    showAllocationChange: true,
    highlights: {
      ana: ['cupPoints'],
      carlos: ['cupPoints'],
    },
  },
  {
    id: 'period-closed',
    label: 'Cierre',
    shortLabel: 'Cierre',
    title: 'Cierra el período de upsolving',
    description: 'La herramienta realiza la última actualización. Las posiciones y los Puntos de la Copa quedan definitivos para la ronda.',
    anaSolvedProblems: 2,
    isFinal: true,
    highlights: {
      ana: ['cupPoints'],
      carlos: ['cupPoints'],
    },
  },
];

function calculateStandings(anaSolvedProblems) {
  return participants
    .map((participant) => {
      const solvedProblems = participant.id === 'ana'
        ? participant.upsolvingProblems.slice(0, anaSolvedProblems)
        : [];
      const bonusDetails = solvedProblems.map((problem) => ({
        ...problem,
        bonus: Math.round(problem.originalPoints * UPSOLVING_RATE),
      }));
      const bonusPoints = bonusDetails.reduce((total, problem) => total + problem.bonus, 0);

      return {
        ...participant,
        bonusDetails,
        bonusPoints,
        performancePoints: participant.contestPoints + bonusPoints,
      };
    })
    .sort((first, second) => second.performancePoints - first.performancePoints)
    .map((participant, index) => ({
      ...participant,
      position: index + 1,
      cupPoints: POINTS_BY_POSITION[index] ?? 1,
    }));
}

const initialStandings = calculateStandings(0);

function AnimatedNumber({ value }) {
  const [displayValue, setDisplayValue] = useState(value);
  const displayValueRef = useRef(value);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleMotionPreferenceChange = (event) => {
      setPrefersReducedMotion(event.matches);
    };

    mediaQuery.addEventListener('change', handleMotionPreferenceChange);
    return () => mediaQuery.removeEventListener('change', handleMotionPreferenceChange);
  }, []);

  useEffect(() => {
    const startValue = displayValueRef.current;

    if (prefersReducedMotion) {
      displayValueRef.current = value;
      return undefined;
    }

    if (startValue === value) {
      return undefined;
    }

    const startedAt = performance.now();
    const duration = 550;
    let frameId;

    const animate = (now) => {
      const progress = Math.min((now - startedAt) / duration, 1);
      const easedProgress = 1 - (1 - progress) ** 3;
      const nextValue = Math.round(startValue + (value - startValue) * easedProgress);

      displayValueRef.current = nextValue;
      setDisplayValue(nextValue);

      if (progress < 1) {
        frameId = window.requestAnimationFrame(animate);
      }
    };

    frameId = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frameId);
  }, [prefersReducedMotion, value]);

  const visibleValue = prefersReducedMotion ? value : displayValue;
  return <span>{visibleValue.toLocaleString('es-CO')}</span>;
}

function PositionLabel({ position }) {
  return `${position}.º`;
}

export default function ScoringSimulation() {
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
    () => calculateStandings(standingsStage.anaSolvedProblems),
    [standingsStage],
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
    ? Math.round(solvedProblem.originalPoints * UPSOLVING_RATE)
    : 0;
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
    if (!isMobile) {
      return;
    }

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
      if (!element) {
        return;
      }

      const currentTop = element.getBoundingClientRect().top;
      const previousTop = previousPositions.current.get(participant.id);
      nextPositions.set(participant.id, currentTop);

      if (reduceMotion || isMobile || previousTop === undefined) {
        return;
      }

      const deltaY = previousTop - currentTop;
      if (deltaY !== 0) {
        element.style.transition = 'none';
        element.style.transform = `translateY(${deltaY}px)`;
        movedElements.push(element);
      }
    });

    previousPositions.current = nextPositions;

    if (movedElements.length === 0) {
      return undefined;
    }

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

  const progressValue = isMobile
    ? currentStageIndex * 2 + (mobileView === 'results' ? 2 : 1)
    : currentStageIndex + 1;
  const progressMaximum = isMobile ? stages.length * 2 : stages.length;
  const mobileViewLabel = mobileView === 'results' ? 'resultados' : 'explicación';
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
  const announcement = isMobile
    ? `Etapa ${currentStageIndex + 1} de ${stages.length}, vista de ${mobileViewLabel}: ${currentStage.title}. ${
      mobileView === 'explanation' ? currentStage.description : 'Consulta los resultados actualizados.'
    }`
    : `Etapa ${currentStageIndex + 1} de ${stages.length}: ${currentStage.title}. ${currentStage.description}`;

  return (
    <section className="scoring-simulation" aria-labelledby="scoring-simulation-heading">
      <header className="scoring-simulation-header">
        <p className="scoring-simulation-eyebrow">Simulación ilustrativa</p>
        <h3 id="scoring-simulation-heading">Del contest al ranking final</h3>
        <p>
          Observa cómo el upsolving modifica el puntaje de desempeño y puede cambiar tanto la posición
          como los Puntos de la Copa.
        </p>
        <p className="scoring-simulation-mobile-instruction">
          En móvil, cada etapa se presenta primero como explicación y luego como resultados.
        </p>
      </header>

      <div
        className="scoring-simulation-announcement"
        aria-live="polite"
        aria-atomic="true"
      >
        {announcement}
      </div>

      <div className="scoring-simulation-progress" ref={progressRef}>
        <div
          className="scoring-simulation-progress-track"
          role="progressbar"
          aria-label="Progreso de la simulación"
          aria-valuemin={1}
          aria-valuemax={progressMaximum}
          aria-valuenow={progressValue}
          aria-valuetext={`Etapa ${currentStageIndex + 1} de ${stages.length}${
            isMobile ? `, vista de ${mobileViewLabel}` : ''
          }: ${currentStage.title}`}
        >
          <span style={{ width: `${(progressValue / progressMaximum) * 100}%` }} />
        </div>
        <ol className="scoring-simulation-steps" aria-label="Etapas de la simulación">
          {stages.map((stage, index) => (
            <li key={stage.id}>
              <button
                type="button"
                className={index === currentStageIndex ? 'is-current' : ''}
                aria-current={index === currentStageIndex ? 'step' : undefined}
                aria-label={`Ir a etapa ${index + 1}: ${stage.title}`}
                onClick={() => goToStage(index)}
              >
                <span>{index + 1}</span>
                <span className="scoring-simulation-step-full-label">{stage.label}</span>
                <span className="scoring-simulation-step-short-label">{stage.shortLabel}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      <div
        className={`scoring-simulation-mobile-result-summary${
          isMobile && mobileView === 'results' ? ' is-visible' : ''
        }`}
        aria-hidden={!isMobile || mobileView !== 'results'}
      >
        <div className="scoring-simulation-stage-meta">
          <span>Resultados de la etapa {currentStageIndex + 1}</span>
          <span className={`scoring-simulation-status${currentStage.isFinal ? ' is-final is-highlighted' : ''}`}>
            {currentStage.isFinal ? 'Resultados definitivos' : 'Ranking provisional'}
          </span>
        </div>
        <h4>{currentStage.title}</h4>
        {changedPositions.length > 0 && (
          <p>
            {changedPositions.map((participant) => (
              <span key={participant.id}>
                {participant.name}: puesto {initialById.get(participant.id).position} → {participant.position}.{' '}
              </span>
            ))}
          </p>
        )}
        {currentStage.showAllocationChange && (
          <div className="scoring-simulation-allocation is-highlighted">
            <strong>
              Asignación anterior → nueva
              <span className="scoring-simulation-change-tag">Se reemplaza</span>
            </strong>
            {standings.map((participant) => (
              <div className="scoring-simulation-allocation-row" key={participant.id}>
                <span>{participant.name}</span>
                <span>
                  <AnimatedNumber value={initialById.get(participant.id).cupPoints} />
                  <span aria-hidden="true"> → </span>
                  <AnimatedNumber value={participant.cupPoints} />
                </span>
              </div>
            ))}
          </div>
        )}
        {currentStage.isFinal && (
          <p>El período de upsolving está cerrado; las soluciones posteriores no generan bonificaciones.</p>
        )}
      </div>

      <div className={`scoring-simulation-layout${isMobile ? ` is-mobile-${mobileView}` : ''}`}>
        <div className="scoring-simulation-stage">
          <div className="scoring-simulation-stage-meta">
            <span>Etapa {currentStageIndex + 1} / {stages.length}</span>
            <span className={`scoring-simulation-status${currentStage.isFinal ? ' is-final is-highlighted' : ''}`}>
              {currentStage.isFinal ? 'Resultados definitivos' : 'Ranking provisional'}
            </span>
          </div>
          <h4>{currentStage.title}</h4>
          <p>{currentStage.description}</p>

          {solvedProblem && (
            <div className="scoring-simulation-bonus-callout is-highlighted">
              <strong>
                Bonificación por upsolving
                <span className="scoring-simulation-change-tag">Nuevo cálculo</span>
              </strong>
              <span>
                {solvedProblem.originalPoints} × {Math.round(UPSOLVING_RATE * 100)} % = {solvedBonus} puntos
              </span>
            </div>
          )}

          {changedPositions.length > 0 && (
            <div className="scoring-simulation-rank-change">
              <strong>Cambio de posiciones</strong>
              {changedPositions.map((participant) => (
                <p key={participant.id}>
                  {participant.name}: del puesto{' '}
                  <PositionLabel position={initialById.get(participant.id).position} /> al{' '}
                  <PositionLabel position={participant.position} />.
                </p>
              ))}
            </div>
          )}

          {currentStage.showAllocationChange && !isMobile && (
            <div className="scoring-simulation-allocation is-highlighted">
              <strong>
                Asignación anterior → nueva
                <span className="scoring-simulation-change-tag">Se reemplaza</span>
              </strong>
              {standings.map((participant) => (
                <div className="scoring-simulation-allocation-row" key={participant.id}>
                  <span>{participant.name}</span>
                  <span>
                    <AnimatedNumber value={initialById.get(participant.id).cupPoints} />
                    <span aria-hidden="true"> → </span>
                    <AnimatedNumber value={participant.cupPoints} />
                  </span>
                </div>
              ))}
            </div>
          )}

          {currentStage.isFinal && !isMobile && (
            <div className="scoring-simulation-final-callout">
              <strong>Período cerrado</strong>
              <span>Las soluciones enviadas después del cierre ya no generan bonificaciones para esta ronda.</span>
            </div>
          )}

          <p className="scoring-simulation-formula">
            <strong>Puntaje de desempeño</strong> = Puntos de AtCoder + Bonificaciones por upsolving
          </p>
        </div>

        <div className="scoring-simulation-board">
          <div className="scoring-simulation-board-heading">
            <h4>Ranking de desempeño</h4>
            <span>Escenario ficticio</span>
          </div>
          {isInitialStage && (
            <p className="scoring-simulation-change-legend">
              <span className="scoring-simulation-change-tag">Valor inicial</span>
              para AtCoder y desempeño; los Puntos de la Copa se asignan por posición.
            </p>
          )}
          <ol className="scoring-simulation-standings" aria-label="Participantes ordenados por puntaje de desempeño">
            {standings.map((participant) => (
              <li
                key={participant.id}
                ref={(element) => {
                  if (element) {
                    participantElements.current.set(participant.id, element);
                  } else {
                    participantElements.current.delete(participant.id);
                  }
                }}
                className="scoring-simulation-participant"
                aria-label={`${PositionLabel({ position: participant.position })} lugar: ${participant.name}`}
              >
                <div className="scoring-simulation-participant-heading">
                  <span
                    className={`scoring-simulation-rank${hasHighlight(participant.id, 'rank') ? ' is-highlighted' : ''}`}
                    aria-hidden="true"
                  >
                    <PositionLabel position={participant.position} />
                  </span>
                  <h5>
                    {participant.name}
                    {hasHighlight(participant.id, 'rank') && (
                      <span className="scoring-simulation-change-tag">Ranking cambió</span>
                    )}
                  </h5>
                  <span className={`scoring-simulation-cup-points${hasHighlight(participant.id, 'cupPoints') ? ' is-highlighted' : ''}`}>
                    <span className="scoring-simulation-cup-label">
                      <span>Puntos de la Copa</span>
                      {hasHighlight(participant.id, 'cupPoints') && (
                        <span className="scoring-simulation-change-tag">{cupPointsChangeLabel}</span>
                      )}
                    </span>
                    <strong><AnimatedNumber value={participant.cupPoints} /></strong>
                  </span>
                </div>
                <dl className="scoring-simulation-metrics">
                  <div className={`scoring-simulation-metric metric-atcoder${hasHighlight(participant.id, 'atcoder') ? ' is-highlighted' : ''}`}>
                    <dt>
                      Puntos de AtCoder
                      {hasHighlight(participant.id, 'atcoder') && !isInitialStage && (
                        <span className="scoring-simulation-change-tag">Actualizado</span>
                      )}
                    </dt>
                    <dd><AnimatedNumber value={participant.contestPoints} /></dd>
                  </div>
                  <div className={`scoring-simulation-metric metric-bonus${hasHighlight(participant.id, 'bonus') ? ' is-highlighted' : ''}`}>
                    <dt>
                      Bonificación por upsolving
                      {hasHighlight(participant.id, 'bonus') && (
                        <span className="scoring-simulation-change-tag">Actualizada</span>
                      )}
                    </dt>
                    <dd><AnimatedNumber value={participant.bonusPoints} /></dd>
                    {participant.bonusDetails.length > 0 && (
                      <small>
                        {participant.bonusDetails.map((problem) => `${problem.id}: +${problem.bonus}`).join(' · ')}
                      </small>
                    )}
                  </div>
                  <div className={`scoring-simulation-metric metric-performance${hasHighlight(participant.id, 'performance') ? ' is-highlighted' : ''}`}>
                    <dt>
                      Puntaje de desempeño
                      {hasHighlight(participant.id, 'performance') && !isInitialStage && (
                        <span className="scoring-simulation-change-tag">Actualizado</span>
                      )}
                    </dt>
                    <dd><AnimatedNumber value={participant.performancePoints} /></dd>
                  </div>
                </dl>
              </li>
            ))}
          </ol>
          <p className="scoring-simulation-cup-note">
            Los Puntos de la Copa se asignan por posición; no se suman al puntaje de desempeño.
          </p>
        </div>
      </div>

      <div className="scoring-simulation-controls" role="group" aria-label="Navegación de la simulación">
        <button
          type="button"
          className="scoring-simulation-control control-secondary"
          onClick={goToPreviousView}
          disabled={previousDisabled}
        >
          {previousButtonLabel}
        </button>
        <button
          type="button"
          className="scoring-simulation-control control-primary"
          onClick={goToNextView}
          disabled={nextDisabled}
        >
          {nextButtonLabel}
        </button>
        <button
          type="button"
          className="scoring-simulation-control control-reset"
          onClick={() => goToStage(0)}
        >
          Reiniciar
        </button>
      </div>

      <p className="scoring-simulation-footnote">
        Ejemplo ficticio: Ana y Carlos no representan participantes ni resultados reales de la Copa.
      </p>
    </section>
  );
}
