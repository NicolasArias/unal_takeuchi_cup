import { calculateUpsolvingBonus } from '../utils/upsolving.js';

export const POINTS_BY_POSITION = [25, 20];

export const participants = [
  {
    id: 'ana',
    name: 'Ana',
    contestPoints: 300,
    atcoderRank: 2,
    upsolvingProblems: [
      { id: 'D', originalPoints: 400 },
      { id: 'F', originalPoints: 450 },
    ],
  },
  {
    id: 'carlos',
    name: 'Carlos',
    contestPoints: 400,
    atcoderRank: 1,
    upsolvingProblems: [],
  },
];

export const stages = [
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
    description: 'Después del contest, Ana obtiene Accepted en el problema D. La bonificación corresponde al {upsolvingBonus}% de su valor original de 400 puntos.',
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

export function getStageDescription(stage, upsolvingBonus) {
  const description = stage.description.replaceAll('{upsolvingBonus}', String(upsolvingBonus));
  const stageStandings = calculateStandings(stage.anaSolvedProblems, upsolvingBonus);
  const tiedParticipants = stageStandings.filter(
    participant => participant.performancePoints === stageStandings[0].performancePoints,
  );
  if (tiedParticipants.length < 2) return description;

  const [leader, other] = tiedParticipants;
  return `${description} Empate en ${leader.performancePoints} puntos: ${leader.name} queda primero por su puesto ${leader.atcoderRank} en el ranking oficial de AtCoder; ${other.name} obtuvo el puesto ${other.atcoderRank}.`;
}

export function calculateStandings(anaSolvedProblems, upsolvingBonus) {
  return participants
    .map((participant) => {
      const solvedProblems = participant.id === 'ana'
        ? participant.upsolvingProblems.slice(0, anaSolvedProblems)
        : [];
      const bonusDetails = solvedProblems.map((problem) => ({
        ...problem,
        bonus: calculateUpsolvingBonus(problem.originalPoints, upsolvingBonus),
      }));
      const bonusPoints = bonusDetails.reduce((total, problem) => total + problem.bonus, 0);

      return {
        ...participant,
        bonusDetails,
        bonusPoints,
        performancePoints: participant.contestPoints + bonusPoints,
      };
    })
    .sort((first, second) => (
      second.performancePoints - first.performancePoints
      || first.atcoderRank - second.atcoderRank
    ))
    .map((participant, index) => ({
      ...participant,
      position: index + 1,
      cupPoints: POINTS_BY_POSITION[index] ?? 1,
    }));
}

export const initialStandings = calculateStandings(0, 0);
