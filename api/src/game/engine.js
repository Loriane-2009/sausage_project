import { GRID_SIZE } from '../constant.js';

// Moteur de jeu : que du calcul, sans WebSocket ni base de données.
// Chaque fonction reçoit un état et renvoie un NOUVEL état (l'ancien n'est
// jamais modifié).
//
// Forme de l'état :
// {
//   gridSize: 20,
//   obstacles: [{ x, y }],
//   food: { x, y } | null,
//   status: 'playing' | 'finished',
//   tick: 0,                    // nombre de pas déjà joués
//   winner: 'id' | null,        // seulement quand la partie est finie
//   snakes: [{
//     id: 'id du joueur',
//     body: [{ x, y }, ...],     // la tête en premier ; vide si le serpent est mort
//     direction: 'right',        // direction du dernier pas
//     nextDirection: 'right',    // direction demandée pour le prochain pas
//     alive: true,
//     score: 0
//   }]
// }

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

// y augmente vers le bas (comme sur un écran)
export const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

const OPPOSITES = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left'
};

const START_LENGTH = 3;

// Ordre des départs : avec 2 joueurs, ils démarrent dans des coins opposés
const START_CORNERS = [
  { top: true, left: true },
  { top: false, left: false },
  { top: true, left: false },
  { top: false, left: true }
];

function samePosition(a, b) {
  return a.x === b.x && a.y === b.y;
}

function isInGrid({ x, y }, gridSize) {
  return x >= 0 && x < gridSize && y >= 0 && y < gridSize;
}

// Serpent de départ : dans un coin (à 1 case des bords), tourné vers le centre
function createSnake(id, index, gridSize) {
  const { top, left } = START_CORNERS[index];
  const direction = left ? 'right' : 'left';
  const step = left ? -1 : 1;
  const y = top ? 1 : gridSize - 2;
  const headX = left ? 1 + START_LENGTH - 1 : gridSize - 2 - (START_LENGTH - 1);

  // La tête d'abord, puis le corps derrière elle
  const body = [];
  for (let i = 0; i < START_LENGTH; i++) {
    body.push({ x: headX + step * i, y });
  }
  return {
    id,
    body,
    direction,
    nextDirection: direction,
    alive: true,
    score: 0
  };
}

// Cases libres : ni obstacle, ni serpent vivant
function freeCells(gridSize, obstacles, snakes) {
  const taken = new Set();
  for (const { x, y } of obstacles) {
    taken.add(`${x},${y}`);
  }
  for (const snake of snakes) {
    for (const { x, y } of snake.body) {
      taken.add(`${x},${y}`);
    }
  }
  const cells = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      if (!taken.has(`${x},${y}`)) {
        cells.push({ x, y });
      }
    }
  }
  return cells;
}

// Place la nourriture sur une case libre (null s'il n'y en a plus).
// `random` renvoie un nombre entre 0 et 1 : les tests peuvent le fixer.
function spawnFood(gridSize, obstacles, snakes, random) {
  const cells = freeCells(gridSize, obstacles, snakes);
  if (cells.length === 0) {
    return null;
  }
  return cells[Math.floor(random() * cells.length)];
}

// Crée une partie : serpents dans les coins, nourriture sur une case libre
export function createGame({
  playerIds,
  obstacles = [],
  gridSize = GRID_SIZE,
  random = Math.random
}) {
  if (
    !Array.isArray(playerIds) ||
    playerIds.length < MIN_PLAYERS ||
    playerIds.length > MAX_PLAYERS
  ) {
    throw new Error(`Il faut entre ${MIN_PLAYERS} et ${MAX_PLAYERS} joueurs`);
  }
  if (new Set(playerIds).size !== playerIds.length) {
    throw new Error('Un joueur ne peut pas apparaître deux fois');
  }

  const snakes = playerIds.map((id, index) => createSnake(id, index, gridSize));

  // Les obstacles ne doivent pas gêner le départ des serpents
  const blocked = obstacles.some(obstacle =>
    snakes.some(snake => snake.body.some(cell => samePosition(cell, obstacle)))
  );
  if (blocked) {
    throw new Error('Un obstacle est sur une case de départ d’un serpent');
  }

  return {
    gridSize,
    obstacles: obstacles.map(({ x, y }) => ({ x, y })),
    food: spawnFood(gridSize, obstacles, snakes, random),
    status: 'playing',
    tick: 0,
    winner: null,
    snakes
  };
}

// Demande un changement de direction pour le prochain pas.
// Sont ignorés : joueur inconnu ou mort, direction inconnue, demi-tour,
// partie finie. Dans ces cas, l'état est renvoyé tel quel.
export function changeDirection(state, playerId, direction) {
  if (state.status !== 'playing' || !Object.hasOwn(DIRECTIONS, direction)) {
    return state;
  }
  const snake = state.snakes.find(s => s.id === playerId);
  if (!snake || !snake.alive) {
    return state;
  }
  // Le demi-tour est comparé à la direction du DERNIER PAS, pas à la
  // direction demandée : deux touches rapides ne peuvent pas faire un demi-tour.
  if (OPPOSITES[snake.direction] === direction) {
    return state;
  }
  return {
    ...state,
    snakes: state.snakes.map(s =>
      s.id === playerId ? { ...s, nextDirection: direction } : s
    )
  };
}

// Un pas de jeu : tout le monde avance en même temps, puis on regarde qui
// meurt, qui mange, et si la partie est finie.
export function tick(state, random = Math.random) {
  if (state.status !== 'playing') {
    return state;
  }
  const { gridSize, obstacles } = state;

  // 1. Chaque serpent vivant avance d'une case. Sans nourriture, la queue
  //    avance aussi (elle libère sa case) ; avec, le serpent grandit.
  const moved = state.snakes.map(snake => {
    if (!snake.alive) {
      return { snake, ate: false };
    }
    const delta = DIRECTIONS[snake.nextDirection];
    const head = { x: snake.body[0].x + delta.x, y: snake.body[0].y + delta.y };
    const ate = state.food !== null && samePosition(head, state.food);
    const body = [head, ...snake.body];
    if (!ate) {
      body.pop();
    }
    return {
      snake: { ...snake, body, direction: snake.nextDirection },
      ate
    };
  });

  // 2. Collisions, calculées sur les nouvelles positions de tous les serpents
  //    (donc simultanées : deux têtes sur la même case, ou qui se croisent,
  //    meurent toutes les deux).
  const results = moved.map(({ snake, ate }) => {
    if (!snake.alive) {
      return { snake, ate: false };
    }
    const head = snake.body[0];
    const dies =
      !isInGrid(head, gridSize) ||
      obstacles.some(obstacle => samePosition(head, obstacle)) ||
      moved.some(other => {
        if (!other.snake.alive) {
          return false;
        }
        // Son propre corps : tout sauf sa tête ; celui des autres : tout
        const cells =
          other.snake === snake ? other.snake.body.slice(1) : other.snake.body;
        return cells.some(cell => samePosition(head, cell));
      });
    if (dies) {
      // Un serpent mort disparaît de la grille
      return { snake: { ...snake, body: [], alive: false }, ate: false };
    }
    return {
      snake: ate ? { ...snake, score: snake.score + 1 } : snake,
      ate
    };
  });

  const snakes = results.map(result => result.snake);

  // 3. Nourriture : si elle a été mangée, une nouvelle apparaît
  const eaten = results.some(result => result.ate);
  const food =
    eaten || state.food === null
      ? spawnFood(gridSize, obstacles, snakes, random)
      : state.food;

  // 4. Fin de partie : il reste au plus un serpent en vie
  const alive = snakes.filter(snake => snake.alive);
  const finished = alive.length <= 1;

  return {
    ...state,
    snakes,
    food,
    tick: state.tick + 1,
    status: finished ? 'finished' : 'playing',
    winner: finished && alive.length === 1 ? alive[0].id : null
  };
}
