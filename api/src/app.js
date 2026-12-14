import cookieParser from 'cookie-parser';
import express from 'express';
import createError from 'http-errors';
import logger from 'morgan';
import mongoose from 'mongoose';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import swaggerUi from 'swagger-ui-express';
import * as yaml from 'js-yaml';

import { databaseUrl } from './config.js';

import indexRouter from './routes/index.js';
import usersRouter from './routes/users.js';
import authRouter from './routes/auth.js';
import mapsRouter from './routes/maps.js';
import gamesRouter from './routes/games.js';
import participationsRouter from './routes/participations.js';
import rankingsRouter from './routes/rankings.js';

const app = express();

// Render est derrière un proxy https : on lui fait confiance pour savoir si la
// requête est en https (req.secure), ce qui règle l'option secure du cookie.
app.set('trust proxy', 1);

app.use(logger('dev'));
app.use(express.json());
// Lit les cookies des requêtes (req.cookies), pour la connexion du front
app.use(cookieParser());

// Front (web/dist) servi par l'API : même adresse, pas besoin de CORS
const webDist = new URL('../../web/dist', import.meta.url);
app.use(express.static(fileURLToPath(webDist)));

app.use('/', indexRouter);
app.use('/api/users', usersRouter);
app.use('/api/auth', authRouter);
app.use('/api/maps', mapsRouter);
app.use('/api/games', gamesRouter);
app.use('/api/games/:id/participations', participationsRouter);
app.use('/api/rankings', rankingsRouter);

// Doc API, lue depuis openapi.yml
const openApiDocument = yaml.load(
  fs.readFileSync(new URL('../openapi.yml', import.meta.url), 'utf8')
);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));

await mongoose.connect(databaseUrl);

// Catch 404 and forward to the error handler
app.use(function (req, res, next) {
  next(createError(404));
});

// Error handler
app.use(function (err, req, res, next) {
  // Valeur unique déjà prise (username ou email) → 409 Conflict
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue ?? {})[0] ?? 'valeur';
    return res.status(409).send({ message: `${field} est déjà utilisé` });
  }

  // Données invalides selon le modèle → 422 Unprocessable Entity
  if (err.name === 'ValidationError') {
    return res.status(422).send({ message: err.message });
  }

  res.status(err.status ?? 500);
  res.send({ message: err.message });
});

export default app;
