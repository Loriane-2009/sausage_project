import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';
import supertest from 'supertest';

import app from '../src/app.js';
import Game from '../src/models/game.js';
import GameMap from '../src/models/GameMap.js';
import { cleanUpDatabase, createUser, generateToken } from './utils.js';

before(() => Game.init());
beforeEach(cleanUpDatabase);
after(() => mongoose.disconnect());

const CODES = ['ABC234', 'DEF234', 'GHK234', 'MNP234'];

describe('GET /api/rankings', () => {
  let alice;
  let bob;
  let carla;
  let easyMap;
  let gameCount;

  beforeEach(async () => {
    alice = await createUser({ username: 'alice', email: 'alice@test.ch' });
    bob = await createUser({ username: 'bob', email: 'bob@test.ch' });
    carla = await createUser({ username: 'carla', email: 'carla@test.ch' });
    easyMap = await GameMap.create({
      name: 'Facile',
      difficulty: 'easy',
      obstacles: [
        { x: 1, y: 1 },
        { x: 2, y: 2 }
      ]
    });
    gameCount = 0;
  });

  const createGame = (players, overrides = {}) =>
    Game.create({
      map: easyMap._id,
      host: players[0][0]._id,
      invitationCode: CODES[gameCount++],
      maxPlayers: 4,
      status: 'finished',
      participations: players.map(([user, score]) => ({
        user: user._id,
        score
      })),
      ...overrides
    });

  const list = async (query = '') =>
    supertest(app)
      .get(`/api/rankings${query}`)
      .set('Authorization', `Bearer ${await generateToken(alice)}`);

  it('200 : meilleur score de chaque joueur, trié avec les rangs', async () => {
    await createGame([
      [alice, 30],
      [bob, 50]
    ]);
    await createGame([[alice, 80]]);
    const res = await list();
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 2);
    assert.deepEqual(res.body.data, [
      { rank: 1, userId: alice.id, username: 'alice', bestScore: 80 },
      { rank: 2, userId: bob.id, username: 'bob', bestScore: 50 }
    ]);
  });

  it('200 : les égalités ont le même rang', async () => {
    await createGame([
      [alice, 50],
      [bob, 50],
      [carla, 30]
    ]);
    const res = await list();
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.data.map(entry => entry.rank),
      [1, 1, 3]
    );
  });

  it('200 : les parties pas terminées sont ignorées', async () => {
    await createGame([[alice, 20]]);
    await createGame([[bob, 100]], { status: 'playing' });
    const res = await list();
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 1);
    assert.equal(res.body.data[0].username, 'alice');
  });

  it('200 : liste vide sans partie terminée', async () => {
    const res = await list();
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { page: 1, pageSize: 10, total: 0, data: [] });
  });

  it('200 : filtre par difficulté', async () => {
    const mediumMap = await GameMap.create({
      name: 'Moyen',
      difficulty: 'medium',
      obstacles: [
        { x: 1, y: 1 },
        { x: 2, y: 2 },
        { x: 3, y: 3 },
        { x: 4, y: 4 }
      ]
    });
    await createGame([[alice, 80]]);
    await createGame([[bob, 50]], { map: mediumMap._id });
    const res = await list('?difficulty=medium');
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 1);
    assert.equal(res.body.data[0].username, 'bob');
  });

  it('200 : pagination', async () => {
    await createGame([
      [alice, 30],
      [bob, 20],
      [carla, 10]
    ]);
    const res = await list('?page=2&pageSize=2');
    assert.equal(res.status, 200);
    assert.equal(res.body.page, 2);
    assert.equal(res.body.pageSize, 2);
    assert.equal(res.body.total, 3);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].rank, 3);
  });

  it('401 : sans token', async () => {
    const res = await supertest(app).get('/api/rankings');
    assert.equal(res.status, 401);
  });

  it('422 : difficulté inconnue', async () => {
    const res = await list('?difficulty=nimporte');
    assert.equal(res.status, 422);
  });

  it('422 : page invalide', async () => {
    const res = await list('?page=0');
    assert.equal(res.status, 422);
  });
});
