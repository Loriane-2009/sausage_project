import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { GRID_SIZE } from '../src/constant.js';
import { changeDirection, createGame, tick } from '../src/game/engine.js';

// Hasard fixé : toujours la première case libre
const firstFree = () => 0;

// Construit un état de test à la main (grille 10x10 par défaut)
function makeState({ snakes, food = null, obstacles = [], gridSize = 10 }) {
  return {
    gridSize,
    obstacles,
    food,
    status: 'playing',
    tick: 0,
    winner: null,
    snakes: snakes.map(({ id, body, direction = 'right', score = 0 }) => ({
      id,
      body,
      direction,
      nextDirection: direction,
      alive: true,
      score
    }))
  };
}

// Un serpent horizontal de 3 cases, la tête à droite en (headX, y)
function horizontal(id, headX, y) {
  return {
    id,
    body: [
      { x: headX, y },
      { x: headX - 1, y },
      { x: headX - 2, y }
    ]
  };
}

const snakeOf = (state, id) => state.snakes.find(s => s.id === id);

describe('Moteur - createGame', () => {
  test('crée 2 serpents de 3 cases dans des coins opposés', () => {
    const game = createGame({ playerIds: ['a', 'b'], random: firstFree });
    assert.equal(game.gridSize, GRID_SIZE);
    assert.equal(game.status, 'playing');
    assert.equal(game.tick, 0);
    assert.equal(game.snakes.length, 2);
    for (const snake of game.snakes) {
      assert.equal(snake.body.length, 3);
      assert.equal(snake.alive, true);
      assert.equal(snake.score, 0);
    }
    const [a, b] = game.snakes;
    assert.deepEqual(a.body[0], { x: 3, y: 1 });
    assert.equal(a.direction, 'right');
    assert.deepEqual(b.body[0], { x: 16, y: 18 });
    assert.equal(b.direction, 'left');
  });

  test('accepte 4 joueurs, tous sur des cases différentes', () => {
    const game = createGame({ playerIds: ['a', 'b', 'c', 'd'] });
    const cells = game.snakes.flatMap(s => s.body.map(c => `${c.x},${c.y}`));
    assert.equal(cells.length, 12);
    assert.equal(new Set(cells).size, 12);
  });

  test('place la nourriture sur une case libre', () => {
    const obstacles = [{ x: 0, y: 0 }];
    const game = createGame({
      playerIds: ['a', 'b'],
      obstacles,
      random: firstFree
    });
    // (0,0) est un obstacle : la première case libre est (1,0)
    assert.deepEqual(game.food, { x: 1, y: 0 });
  });

  test('refuse un mauvais nombre de joueurs', () => {
    assert.throws(() => createGame({ playerIds: ['a'] }), /entre 2 et 4/);
    assert.throws(
      () => createGame({ playerIds: ['a', 'b', 'c', 'd', 'e'] }),
      /entre 2 et 4/
    );
    assert.throws(() => createGame({}), /entre 2 et 4/);
  });

  test('refuse deux fois le même joueur', () => {
    assert.throws(() => createGame({ playerIds: ['a', 'a'] }), /deux fois/);
  });

  test('refuse un obstacle sur une case de départ', () => {
    assert.throws(
      () => createGame({ playerIds: ['a', 'b'], obstacles: [{ x: 3, y: 1 }] }),
      /case de départ/
    );
  });

  test('ne modifie pas la liste d’obstacles reçue', () => {
    const obstacles = [{ x: 5, y: 5 }];
    const game = createGame({ playerIds: ['a', 'b'], obstacles });
    assert.notEqual(game.obstacles[0], obstacles[0]);
    assert.deepEqual(game.obstacles, obstacles);
  });
});

describe('Moteur - changeDirection', () => {
  const base = () =>
    makeState({
      snakes: [horizontal('a', 4, 2), horizontal('b', 4, 7)]
    });

  test('change la direction du prochain pas', () => {
    const next = changeDirection(base(), 'a', 'down');
    assert.equal(snakeOf(next, 'a').nextDirection, 'down');
    assert.equal(snakeOf(next, 'a').direction, 'right');
    assert.equal(snakeOf(next, 'b').nextDirection, 'right');
  });

  test('ne modifie pas l’état reçu', () => {
    const state = base();
    changeDirection(state, 'a', 'down');
    assert.equal(snakeOf(state, 'a').nextDirection, 'right');
  });

  test('ignore le demi-tour', () => {
    const state = base();
    assert.equal(changeDirection(state, 'a', 'left'), state);
  });

  test('ignore deux touches rapides qui feraient un demi-tour', () => {
    // haut puis gauche avant le prochain pas : gauche serait un demi-tour
    // par rapport au dernier pas (droite), donc refusé
    let state = changeDirection(base(), 'a', 'up');
    state = changeDirection(state, 'a', 'left');
    assert.equal(snakeOf(state, 'a').nextDirection, 'up');
  });

  test('ignore une direction inconnue ou un joueur inconnu', () => {
    const state = base();
    assert.equal(changeDirection(state, 'a', 'diagonale'), state);
    assert.equal(changeDirection(state, 'a', undefined), state);
    assert.equal(changeDirection(state, 'zzz', 'up'), state);
  });

  test('ignore un joueur mort ou une partie finie', () => {
    const dead = base();
    dead.snakes[0].alive = false;
    assert.equal(changeDirection(dead, 'a', 'up'), dead);

    const finished = { ...base(), status: 'finished' };
    assert.equal(changeDirection(finished, 'a', 'up'), finished);
  });
});

describe('Moteur - tick : déplacements', () => {
  test('les serpents avancent d’une case, sans grandir', () => {
    const state = makeState({
      snakes: [horizontal('a', 4, 2), horizontal('b', 4, 7)],
      food: { x: 9, y: 9 }
    });
    const next = tick(state);
    assert.equal(next.tick, 1);
    assert.deepEqual(snakeOf(next, 'a').body, [
      { x: 5, y: 2 },
      { x: 4, y: 2 },
      { x: 3, y: 2 }
    ]);
    assert.equal(snakeOf(next, 'a').direction, 'right');
    assert.equal(next.status, 'playing');
    assert.deepEqual(next.food, { x: 9, y: 9 });
  });

  test('tourne quand une direction a été demandée', () => {
    let state = makeState({
      snakes: [horizontal('a', 4, 2), horizontal('b', 4, 7)]
    });
    state = changeDirection(state, 'a', 'down');
    const next = tick(state);
    assert.deepEqual(snakeOf(next, 'a').body[0], { x: 4, y: 3 });
    assert.equal(snakeOf(next, 'a').direction, 'down');
  });

  test('ne modifie pas l’état reçu', () => {
    const state = makeState({
      snakes: [horizontal('a', 4, 2), horizontal('b', 4, 7)]
    });
    const copy = structuredClone(state);
    tick(state);
    assert.deepEqual(state, copy);
  });

  test('un serpent peut aller sur la case que sa queue vient de quitter', () => {
    // Serpent de 4 cases en carré : sa tête rejoint la case de sa queue
    const state = makeState({
      snakes: [
        {
          id: 'a',
          direction: 'up',
          body: [
            { x: 3, y: 3 },
            { x: 3, y: 4 },
            { x: 4, y: 4 },
            { x: 4, y: 3 }
          ]
        },
        horizontal('b', 4, 8)
      ]
    });
    const turned = changeDirection(state, 'a', 'right');
    const next = tick(turned);
    assert.equal(snakeOf(next, 'a').alive, true);
    assert.deepEqual(snakeOf(next, 'a').body[0], { x: 4, y: 3 });
  });
});

describe('Moteur - tick : collisions', () => {
  test('un mur tue le serpent', () => {
    const state = makeState({
      snakes: [horizontal('a', 9, 2), horizontal('b', 4, 7)]
    });
    const next = tick(state);
    assert.equal(snakeOf(next, 'a').alive, false);
    assert.deepEqual(snakeOf(next, 'a').body, []);
    assert.equal(snakeOf(next, 'b').alive, true);
  });

  test('chaque bord de la grille tue', () => {
    const cases = [
      {
        direction: 'up',
        body: [
          { x: 5, y: 0 },
          { x: 5, y: 1 }
        ]
      },
      {
        direction: 'down',
        body: [
          { x: 5, y: 9 },
          { x: 5, y: 8 }
        ]
      },
      {
        direction: 'left',
        body: [
          { x: 0, y: 5 },
          { x: 1, y: 5 }
        ]
      },
      {
        direction: 'right',
        body: [
          { x: 9, y: 5 },
          { x: 8, y: 5 }
        ]
      }
    ];
    for (const { direction, body } of cases) {
      const state = makeState({
        snakes: [{ id: 'a', direction, body }, horizontal('b', 4, 7)]
      });
      assert.equal(snakeOf(tick(state), 'a').alive, false, direction);
    }
  });

  test('un obstacle tue le serpent', () => {
    const state = makeState({
      snakes: [horizontal('a', 4, 2), horizontal('b', 4, 7)],
      obstacles: [{ x: 5, y: 2 }]
    });
    const next = tick(state);
    assert.equal(snakeOf(next, 'a').alive, false);
    assert.equal(snakeOf(next, 'b').alive, true);
  });

  test('son propre corps tue le serpent', () => {
    // Serpent de 5 cases qui tourne sur lui-même
    const state = makeState({
      snakes: [
        {
          id: 'a',
          direction: 'up',
          body: [
            { x: 3, y: 3 },
            { x: 3, y: 4 },
            { x: 4, y: 4 },
            { x: 4, y: 3 },
            { x: 4, y: 2 }
          ]
        },
        horizontal('b', 4, 8)
      ]
    });
    const turned = changeDirection(state, 'a', 'right');
    const next = tick(turned);
    assert.equal(snakeOf(next, 'a').alive, false);
  });

  test('le corps d’un autre serpent tue', () => {
    const state = makeState({
      snakes: [
        // a monte vers le corps de b
        {
          id: 'a',
          direction: 'up',
          body: [
            { x: 5, y: 5 },
            { x: 5, y: 6 },
            { x: 5, y: 7 }
          ]
        },
        {
          id: 'b',
          direction: 'right',
          body: [
            { x: 7, y: 4 },
            { x: 6, y: 4 },
            { x: 5, y: 4 },
            { x: 4, y: 4 }
          ]
        }
      ]
    });
    const next = tick(state);
    assert.equal(snakeOf(next, 'a').alive, false);
    assert.equal(snakeOf(next, 'b').alive, true);
  });

  test('deux têtes sur la même case : les deux meurent', () => {
    const state = makeState({
      snakes: [
        horizontal('a', 3, 5),
        {
          id: 'b',
          direction: 'left',
          body: [
            { x: 5, y: 5 },
            { x: 6, y: 5 },
            { x: 7, y: 5 }
          ]
        }
      ]
    });
    // Les deux têtes arrivent en (4, 5)
    const next = tick(state);
    assert.equal(snakeOf(next, 'a').alive, false);
    assert.equal(snakeOf(next, 'b').alive, false);
    assert.equal(next.status, 'finished');
    assert.equal(next.winner, null);
  });

  test('deux têtes face à face qui se croisent : les deux meurent', () => {
    const state = makeState({
      snakes: [
        horizontal('a', 4, 5),
        {
          id: 'b',
          direction: 'left',
          body: [
            { x: 5, y: 5 },
            { x: 6, y: 5 },
            { x: 7, y: 5 }
          ]
        }
      ]
    });
    const next = tick(state);
    assert.equal(snakeOf(next, 'a').alive, false);
    assert.equal(snakeOf(next, 'b').alive, false);
  });

  test('un serpent mort libère la grille', () => {
    const state = makeState({
      snakes: [
        horizontal('a', 9, 2),
        horizontal('b', 4, 7),
        horizontal('c', 4, 5)
      ]
    });
    const next = tick(state);
    assert.equal(snakeOf(next, 'a').alive, false);
    assert.equal(next.status, 'playing');
    // Un serpent mort ne bouge plus et n’est plus compté
    const after = tick(next);
    assert.deepEqual(snakeOf(after, 'a').body, []);
    assert.equal(after.tick, 2);
  });
});

describe('Moteur - tick : nourriture et scores', () => {
  const eating = () =>
    makeState({
      snakes: [horizontal('a', 4, 2), horizontal('b', 4, 7)],
      food: { x: 5, y: 2 }
    });

  test('manger fait grandir, marque un point et fait réapparaître la nourriture', () => {
    const next = tick(eating(), firstFree);
    const a = snakeOf(next, 'a');
    assert.equal(a.body.length, 4);
    assert.deepEqual(a.body[0], { x: 5, y: 2 });
    assert.equal(a.score, 1);
    assert.equal(snakeOf(next, 'b').score, 0);
    // première case libre de la grille : (0,0)
    assert.deepEqual(next.food, { x: 0, y: 0 });
  });

  test('la nouvelle nourriture n’apparaît jamais sur un obstacle ni un serpent', () => {
    const state = makeState({
      snakes: [horizontal('a', 4, 0), horizontal('b', 4, 7)],
      food: { x: 5, y: 0 },
      obstacles: [
        { x: 0, y: 0 },
        { x: 1, y: 0 }
      ]
    });
    // Première case libre de la ligne 0 : (0,0) et (1,0) sont des obstacles,
    // (2,0) à (5,0) sont occupées par a (qui vient de manger), donc (6,0)
    const next = tick(state, firstFree);
    assert.deepEqual(next.food, { x: 6, y: 0 });
  });

  test('les scores s’accumulent d’un pas à l’autre', () => {
    let state = makeState({
      snakes: [horizontal('a', 3, 2), horizontal('b', 4, 7)],
      food: { x: 4, y: 2 }
    });
    state = tick(state, () => 0.999999); // dernière case libre
    assert.equal(snakeOf(state, 'a').score, 1);
    state = { ...state, food: { x: 5, y: 2 } };
    state = tick(state, firstFree);
    assert.equal(snakeOf(state, 'a').score, 2);
    assert.equal(snakeOf(state, 'a').body.length, 5);
  });

  test('un serpent qui meurt sur la nourriture ne marque pas et la laisse en place', () => {
    // Les deux têtes arrivent en (4,5), où se trouve la nourriture
    const state = makeState({
      snakes: [
        horizontal('a', 3, 5),
        {
          id: 'b',
          direction: 'left',
          body: [
            { x: 5, y: 5 },
            { x: 6, y: 5 },
            { x: 7, y: 5 }
          ]
        }
      ],
      food: { x: 4, y: 5 }
    });
    const next = tick(state, firstFree);
    assert.equal(snakeOf(next, 'a').alive, false);
    assert.equal(snakeOf(next, 'b').alive, false);
    assert.equal(snakeOf(next, 'a').score, 0);
    assert.equal(snakeOf(next, 'b').score, 0);
    assert.deepEqual(next.food, { x: 4, y: 5 });
  });

  test('sans nourriture, elle réapparaît dès qu’une case est libre', () => {
    const state = makeState({
      snakes: [horizontal('a', 4, 2), horizontal('b', 4, 7)],
      food: null
    });
    const next = tick(state, firstFree);
    assert.deepEqual(next.food, { x: 0, y: 0 });
  });

  test('s’il n’y a plus de case libre, il n’y a plus de nourriture', () => {
    // Grille 2x2 : le serpent mange et occupe la dernière case libre
    const state = makeState({
      gridSize: 2,
      snakes: [{ id: 'a', direction: 'right', body: [{ x: 0, y: 0 }] }],
      food: { x: 1, y: 0 },
      obstacles: [
        { x: 0, y: 1 },
        { x: 1, y: 1 }
      ]
    });
    const next = tick(state, firstFree);
    assert.equal(snakeOf(next, 'a').score, 1);
    assert.equal(next.food, null);
  });
});

describe('Moteur - tick : fin de partie', () => {
  test('la partie continue tant que 2 serpents sont en vie', () => {
    const state = makeState({
      snakes: [horizontal('a', 4, 2), horizontal('b', 4, 7)]
    });
    const next = tick(state);
    assert.equal(next.status, 'playing');
    assert.equal(next.winner, null);
  });

  test('le dernier serpent en vie gagne', () => {
    const state = makeState({
      snakes: [horizontal('a', 9, 2), horizontal('b', 4, 7)]
    });
    const next = tick(state);
    assert.equal(next.status, 'finished');
    assert.equal(next.winner, 'b');
  });

  test('avec 3 joueurs, la partie continue après une mort', () => {
    const state = makeState({
      snakes: [
        horizontal('a', 9, 2),
        horizontal('b', 4, 7),
        horizontal('c', 4, 5)
      ]
    });
    const next = tick(state);
    assert.equal(next.status, 'playing');
    assert.equal(next.winner, null);
  });

  test('une partie finie ne change plus', () => {
    const finished = {
      ...makeState({
        snakes: [horizontal('a', 4, 2), horizontal('b', 4, 7)]
      }),
      status: 'finished',
      winner: 'a'
    };
    assert.equal(tick(finished), finished);
  });
});

describe('Moteur - partie complète', () => {
  test('une partie créée avec createGame se joue jusqu’au bout', () => {
    let game = createGame({
      playerIds: ['a', 'b'],
      obstacles: [
        { x: 5, y: 5 },
        { x: 14, y: 14 }
      ],
      random: firstFree
    });
    // Personne ne tourne : les serpents finissent par heurter un mur
    for (let i = 0; i < 100 && game.status === 'playing'; i++) {
      game = tick(game, firstFree);
    }
    assert.equal(game.status, 'finished');
  });
});
