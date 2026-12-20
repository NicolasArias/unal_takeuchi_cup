import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateStandings,
  getStageDescription,
  stages,
} from './scoringSimulationData.js';

test('official AtCoder rank breaks a performance-points tie', () => {
  const standings = calculateStandings(1, 25);

  assert.deepEqual(
    standings.map(({ name, performancePoints, position }) => ({
      name,
      performancePoints,
      position,
    })),
    [
      { name: 'Carlos', performancePoints: 400, position: 1 },
      { name: 'Ana', performancePoints: 400, position: 2 },
    ],
  );
});

test('explains the tie only when the configured bonus creates one', () => {
  const description = getStageDescription(stages[1], 25);
  const noTieDescription = getStageDescription(stages[1], 20);

  assert.match(description, /Empate en 400 puntos: Carlos queda primero/);
  assert.match(description, /Ana obtuvo el puesto 2/);
  assert.doesNotMatch(noTieDescription, /Empate en/);
});
