// Tests de la connexion par cookie (utilisée par le front) :
// - POST /api/auth/session pose un cookie httpOnly et ne renvoie pas le token
// - POST /api/auth/tokens (clients de l'API) ne pose pas de cookie
// - les routes protégées acceptent ce cookie
// - DELETE /api/auth/session efface le cookie (déconnexion)

import assert from 'node:assert/strict';
import { after, beforeEach, describe, test } from 'node:test';

import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import supertest from 'supertest';

import app from '../src/app.js';
import { cleanUpDatabase, createUser, generateToken } from './utils.js';

beforeEach(cleanUpDatabase);
after(() => mongoose.disconnect());

// Renvoie le header Set-Cookie du cookie « token », ou undefined
function getTokenCookie(res) {
  return (res.headers['set-cookie'] ?? []).find(cookie =>
    cookie.startsWith('token=')
  );
}

async function login() {
  await createUser({ username: 'lea', password: 'motdepasse123' });
  return supertest(app)
    .post('/api/auth/session')
    .send({ username: 'lea', password: 'motdepasse123' });
}

describe('POST /api/auth/session', () => {
  test('pose un cookie httpOnly qui contient un JWT valide', async () => {
    const res = await login();

    assert.equal(res.status, 200);
    const cookie = getTokenCookie(res);
    assert.ok(cookie, 'le cookie token doit être posé');
    const token = cookie.split(';')[0].replace('token=', '');
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    assert.equal(payload.sub, res.body.user.id);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
    assert.match(cookie, /Path=\//);
    assert.match(cookie, /Max-Age=604800/); // 7 jours
  });

  test("renvoie l'utilisateur, sans le token ni le mot de passe", async () => {
    const res = await login();

    assert.equal(res.body.token, undefined);
    assert.equal(res.body.user.username, 'lea');
    assert.equal(res.body.user.role, 'user');
    assert.equal(typeof res.body.user.id, 'string');
    assert.equal(res.body.user.passwordHash, undefined);
  });

  test("n'ajoute pas l'option Secure en http (local)", async () => {
    const res = await login();

    assert.doesNotMatch(getTokenCookie(res), /Secure/);
  });

  test("ajoute l'option Secure en https (Render)", async () => {
    await createUser({ username: 'lea', password: 'motdepasse123' });

    // Render indique que la requête d'origine était en https
    const res = await supertest(app)
      .post('/api/auth/session')
      .set('X-Forwarded-Proto', 'https')
      .send({ username: 'lea', password: 'motdepasse123' });

    assert.match(getTokenCookie(res), /Secure/);
  });

  test('renvoie 401 sans cookie si les identifiants sont faux', async () => {
    await createUser({ username: 'lea', password: 'motdepasse123' });

    const res = await supertest(app)
      .post('/api/auth/session')
      .send({ username: 'lea', password: 'mauvais-mdp' });

    assert.equal(res.status, 401);
    assert.equal(res.body.message, 'Identifiants incorrects');
    assert.equal(getTokenCookie(res), undefined);
  });

  test('renvoie 422 si le password manque', async () => {
    const res = await supertest(app)
      .post('/api/auth/session')
      .send({ username: 'lea' });

    assert.equal(res.status, 422);
    assert.equal(getTokenCookie(res), undefined);
  });
});

describe("POST /api/auth/tokens (clients de l'API)", () => {
  test('renvoie le token sans poser de cookie', async () => {
    await createUser({ username: 'lea', password: 'motdepasse123' });

    const res = await supertest(app)
      .post('/api/auth/tokens')
      .send({ username: 'lea', password: 'motdepasse123' });

    assert.equal(res.status, 200);
    assert.equal(typeof res.body.token, 'string');
    assert.equal(getTokenCookie(res), undefined);
  });
});

describe('Route protégée avec le cookie', () => {
  test('accepte le cookie à la place du header Authorization', async () => {
    const user = await createUser({ username: 'lea' });

    const res = await supertest(app)
      .get(`/api/users/${user.id}`)
      .set('Cookie', `token=${generateToken(user)}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.username, 'lea');
  });

  test('renvoie 401 si le cookie contient un token invalide', async () => {
    const user = await createUser({ username: 'lea' });

    const res = await supertest(app)
      .get(`/api/users/${user.id}`)
      .set('Cookie', 'token=pas-un-vrai-token');

    assert.equal(res.status, 401);
  });

  test('le header Authorization est prioritaire sur le cookie', async () => {
    const user = await createUser({ username: 'lea' });

    // Cookie valide, mais header mal formé : c'est le header qui compte
    const res = await supertest(app)
      .get(`/api/users/${user.id}`)
      .set('Cookie', `token=${generateToken(user)}`)
      .set('Authorization', 'Basic abc');

    assert.equal(res.status, 401);
  });
});

describe('DELETE /api/auth/session', () => {
  test('renvoie 204 et efface le cookie', async () => {
    const res = await supertest(app).delete('/api/auth/session');

    assert.equal(res.status, 204);
    const cookie = getTokenCookie(res);
    assert.ok(cookie, 'le serveur doit renvoyer un cookie vide');
    assert.ok(cookie.startsWith('token=;'));
    assert.match(cookie, /Expires=Thu, 01 Jan 1970/);
  });
});
