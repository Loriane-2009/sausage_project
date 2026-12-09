// Tests de la page d'accueil API et doc /api-docs

import assert from 'node:assert/strict';
import { after, describe, test } from 'node:test';

import mongoose from 'mongoose';
import supertest from 'supertest';

import app from '../src/app.js';

after(() => mongoose.disconnect());

describe('GET /', () => {
  test("renvoie le nom de l'API et le lien vers la doc", async () => {
    const res = await supertest(app).get('/');

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { name: 'Sausage API', docs: '/api-docs' });
  });
});

describe('GET /api-docs', () => {
  test('affiche la documentation OpenAPI en HTML', async () => {
    const res = await supertest(app).get('/api-docs/');

    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /text\/html/);
    assert.match(res.text, /swagger-ui/i);
  });
});
