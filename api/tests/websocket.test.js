import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';

import mongoose from 'mongoose';
import { WSClient } from 'wsmini';

import app from '../src/app.js';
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
