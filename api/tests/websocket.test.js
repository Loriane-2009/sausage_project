import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';
import supertest from 'supertest';
import { WSClient, WSClientRoom } from 'wsmini';

import app from '../src/app.js';
import Game from '../src/models/game.js';
import GameMap from '../src/models/GameMap.js';
import User from '../src/models/user.js';
import { startWsServer } from '../src/ws.js';
import { cleanUpDatabase, createUser, generateToken } from './utils.js';

let server;
let wsServer;
let url;

before(async () => {
  server = createServer(app);
  wsServer = startWsServer(server);
  await new Promise(resolve => server.listen(0, resolve));
  url = `ws://localhost:${server.address().port}/ws`;
});

beforeEach(cleanUpDatabase);

after(async () => {
  wsServer.close();
  await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
});

// Ouvre un WebSocket comme le ferait le navigateur du front : sans envoyer
// de token, seulement avec le cookie. Renvoie la réponse du serveur
// (« auth-success » ou « auth-failed »).
function connectWithCookie(cookie) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url, {
      protocols: ['ws.mini'],
      headers: { cookie }
    });
    socket.onmessage = event => {
      resolve(JSON.parse(event.data).action);
      socket.close();
    };
    socket.onerror = reject;
  });
}

describe('WebSocket /ws', () => {
  it('ping : un utilisateur connecté reçoit pong et son pseudo', async () => {
    const user = await createUser({
      username: 'alice',
      email: 'alice@test.ch'
    });
    const client = new WSClient(url);
    await client.connect(await generateToken(user));
    const res = await client.rpc('ping');
    client.close();
    assert.deepEqual(res, { pong: true, username: 'alice' });
  });

  it('refuse la connexion sans token', async () => {
    const client = new WSClient(url);
    await assert.rejects(client.connect(), /WS auth failed/);
  });

  it('refuse un token invalide', async () => {
    const client = new WSClient(url);
    await assert.rejects(client.connect('pas-un-token'), /WS auth failed/);
  });

  it("refuse le token d'un utilisateur supprimé", async () => {
    const user = await createUser({ username: 'bob', email: 'bob@test.ch' });
    const token = await generateToken(user);
    await User.findByIdAndDelete(user._id);
    const client = new WSClient(url);
    await assert.rejects(client.connect(token), /WS auth failed/);
  });

  it('accepte le cookie du navigateur à la place du token', async () => {
    const user = await createUser({
      username: 'carla',
      email: 'carla@test.ch'
    });
    const action = await connectWithCookie(`token=${generateToken(user)}`);
    assert.equal(action, 'auth-success');
  });

  it('refuse un cookie qui contient un token invalide', async () => {
    const action = await connectWithCookie('token=pas-un-token');
    assert.equal(action, 'auth-failed');
  });
});

describe('WebSocket /ws : salle de jeu', () => {
  let alice;
  let bob;
  let game;
  let clients = [];

  beforeEach(async () => {
    alice = await createUser({ username: 'alice', email: 'alice@test.ch' });
    bob = await createUser({ username: 'bob', email: 'bob@test.ch' });
    const map = await GameMap.create({
      name: 'Test',
      difficulty: 'easy',
      obstacles: [
        { x: 10, y: 5 },
        { x: 10, y: 14 }
      ]
    });
    game = await Game.create({
      map: map._id,
      host: alice._id,
      invitationCode: 'TEST01',
      maxPlayers: 4,
      participations: [{ user: alice._id }, { user: bob._id }]
    });
  });

  afterEach(async () => {
    for (const client of clients) {
      client.close();
    }
    clients = [];
    while (wsServer.rooms.size > 0) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
  });

  async function connectPlayer(user) {
    const client = new WSClientRoom(url);
    await client.connect(generateToken(user));
    clients.push(client);
    return client;
  }

  async function joinGame(user) {
    const client = await connectPlayer(user);
    const room = await client.roomCreateOrJoin(game.id);
    return { client, room };
  }

  function waitForPlayers(room, count) {
    return new Promise(resolve => {
      room.onClients(players => {
        if (players.length === count) {
          resolve(players);
        }
      });
    });
  }

  function waitForState(room) {
    return new Promise(resolve => room.onMessage(resolve));
  }

  function waitForError(client) {
    return new Promise(resolve => client.on('ws:error', resolve));
  }

  async function startGameWithAliceAndBob() {
    const aliceGame = await joinGame(alice);
    const bobGame = await joinGame(bob);
    const state = waitForState(bobGame.room);
    aliceGame.room.sendCmd('start_game');
    return { aliceGame, bobGame, firstState: await state };
  }

  it('join-game : deux joueurs voient la même liste de joueurs', async () => {
    const aliceGame = await joinGame(alice);
    const bobGame = await joinGame(bob);
    const expected = [
      { userId: alice.id, username: 'alice' },
      { userId: bob.id, username: 'bob' }
    ];
    assert.deepEqual(await waitForPlayers(aliceGame.room, 2), expected);
    assert.deepEqual(bobGame.room.clients, expected);
  });

  it('join-game : refuse un joueur qui ne participe pas à la partie', async () => {
    const eve = await createUser({ username: 'eve', email: 'eve@test.ch' });
    const client = await connectPlayer(eve);
    await assert.rejects(
      client.roomCreateOrJoin(game.id),
      /Tu ne participes pas à cette partie/
    );
  });

  it("join-game : un joueur déjà connecté entre dans la salle après avoir rejoint la partie via l'API", async () => {
    const carla = await createUser({
      username: 'carla',
      email: 'carla@test.ch'
    });
    const client = await connectPlayer(carla);
    await supertest(app)
      .post(`/api/games/${game.id}/participations`)
      .set('Authorization', `Bearer ${generateToken(carla)}`)
      .send({ invitationCode: 'TEST01' })
      .expect(201);
    const room = await client.roomCreateOrJoin(game.id);
    assert.deepEqual(room.clients, [{ userId: carla.id, username: 'carla' }]);
  });

  it("join-game : refuse un joueur qui a quitté la partie via l'API", async () => {
    const client = await connectPlayer(bob);
    await supertest(app)
      .delete(`/api/games/${game.id}/participations/${bob.id}`)
      .set('Authorization', `Bearer ${generateToken(bob)}`)
      .expect(204);
    await assert.rejects(
      client.roomCreateOrJoin(game.id),
      /Tu ne participes pas à cette partie/
    );
  });

  it("join-game : refuse un joueur dont la partie a été supprimée via l'API", async () => {
    const client = await connectPlayer(bob);
    await supertest(app)
      .delete(`/api/games/${game.id}`)
      .set('Authorization', `Bearer ${generateToken(alice)}`)
      .expect(204);
    await assert.rejects(
      client.roomCreateOrJoin(game.id),
      /Tu ne participes pas à cette partie/
    );
  });

  it('join-game : refuse de rejoindre une partie déjà lancée', async () => {
    const carla = await createUser({
      username: 'carla',
      email: 'carla@test.ch'
    });
    game.participations.push({ user: carla._id });
    await game.save();
    const carlaClient = await connectPlayer(carla);
    await startGameWithAliceAndBob();
    await assert.rejects(
      carlaClient.roomCreateOrJoin(game.id),
      /La partie a déjà commencé/
    );
  });

  it("start_game : l'hôte lance la partie et les joueurs reçoivent l'état du moteur", async () => {
    const { firstState } = await startGameWithAliceAndBob();
    assert.deepEqual(
      firstState.snakes.map(snake => snake.username),
      ['alice', 'bob']
    );
    for (const snake of firstState.snakes) {
      assert.equal(snake.body.length, 3);
      assert.equal(snake.alive, true);
    }
    assert.equal(firstState.obstacles.length, 2);
    assert.ok(firstState.food);
  });

  it('start_game : la partie passe en playing en base', async () => {
    await startGameWithAliceAndBob();
    const saved = await Game.findById(game.id);
    assert.equal(saved.status, 'playing');
  });

  it("start_game : refuse un joueur qui n'est pas l'hôte", async () => {
    await joinGame(alice);
    const bobGame = await joinGame(bob);
    const error = waitForError(bobGame.client);
    bobGame.room.sendCmd('start_game');
    assert.equal(await error, "Seul l'hôte peut lancer la partie");
  });

  it('start_game : refuse de lancer avec moins de 2 joueurs', async () => {
    const aliceGame = await joinGame(alice);
    const error = waitForError(aliceGame.client);
    aliceGame.room.sendCmd('start_game');
    assert.equal(await error, 'Il faut au moins 2 joueurs');
  });

  it('direction : refusée avant le lancement de la partie', async () => {
    const aliceGame = await joinGame(alice);
    const error = waitForError(aliceGame.client);
    aliceGame.room.sendCmd('direction', { dir: 'up' });
    assert.equal(await error, "La partie n'a pas commencé");
  });

  it('direction : refuse une direction inconnue', async () => {
    const { bobGame } = await startGameWithAliceAndBob();
    const error = waitForError(bobGame.client);
    bobGame.room.sendCmd('direction', { dir: 'diagonale' });
    assert.equal(await error, 'Direction inconnue');
  });

  it('fin de partie : scores et rangs enregistrés en base, message end', async () => {
    const aliceGame = await joinGame(alice);
    await joinGame(bob);
    const end = new Promise(resolve => aliceGame.room.onCmd('end', resolve));
    aliceGame.room.sendCmd('start_game');
    const { results } = await end;

    assert.deepEqual(results.map(result => result.username).sort(), [
      'alice',
      'bob'
    ]);
    const saved = await Game.findById(game.id);
    assert.equal(saved.status, 'finished');
    for (const result of results) {
      const participation = saved.participations.find(
        p => p.user.toString() === result.userId
      );
      assert.equal(participation.score, result.score);
      assert.equal(participation.rank, result.rank);
    }
  });
});
