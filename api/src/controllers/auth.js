import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

import { jwtExpiresIn, jwtSecret } from '../config.js';
import {
  authCookieMaxAge,
  authCookieName,
  authCookieOptions
} from '../lib/authCookie.js';
import User from '../models/user.js';

// Vérifie username et password (commun aux deux façons de se connecter).
// Renvoie l'utilisateur si tout est bon. Sinon, envoie l'erreur (422 ou 401)
// et renvoie null : la route appelante doit alors s'arrêter.
async function checkCredentials(req, res) {
  const { username, password } = req.body ?? {};

  if (typeof username !== 'string' || typeof password !== 'string') {
    res.status(422).send({ message: 'username et password sont obligatoires' });
    return null;
  }

  const user = await User.findOne({ username: username.trim() }).exec();

  // Même message si le username n'existe pas ou si le mot de passe est faux :
  // on ne révèle pas quels usernames existent.
  const valid = user && (await bcrypt.compare(password, user.passwordHash));
  if (!valid) {
    res.status(401).send({ message: 'Identifiants incorrects' });
    return null;
  }

  return user;
}

// Crée le JWT. « sub » (subject) = l'id de l'utilisateur, standard des JWT
function signToken(user) {
  return jwt.sign({ sub: user._id.toString() }, jwtSecret, {
    expiresIn: jwtExpiresIn
  });
}

// POST /api/auth/tokens — connexion des clients de l'API (Postman, tests…) :
// renvoie le JWT dans la réponse, à envoyer ensuite dans le header Authorization.
export async function createToken(req, res) {
  const user = await checkCredentials(req, res);
  if (!user) {
    return;
  }

  res.send({ token: signToken(user) });
}

// POST /api/auth/session — connexion du front :
// pose le JWT dans un cookie httpOnly, que le JavaScript ne peut pas lire.
// La réponse contient seulement l'utilisateur, jamais le token.
export async function createSession(req, res) {
  const user = await checkCredentials(req, res);
  if (!user) {
    return;
  }

  res.cookie(authCookieName, signToken(user), {
    ...authCookieOptions(req),
    maxAge: authCookieMaxAge
  });
  res.send({ user });
}

// DELETE /api/auth/session — déconnexion du front : efface le cookie
export function deleteSession(req, res) {
  res.clearCookie(authCookieName, authCookieOptions(req));
  res.sendStatus(204);
}
