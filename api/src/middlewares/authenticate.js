import jwt from 'jsonwebtoken';

import { jwtSecret } from '../config.js';
import { authCookieName } from '../lib/authCookie.js';
import User from '../models/user.js';

// Une réponse 401 doit indiquer au client comment s'authentifier
// (header WWW-Authenticate, voir le cours Express Authentication).
function unauthorized(res, message) {
  return res.status(401).set('WWW-Authenticate', 'Bearer').send({ message });
}

// Cherche le token :
// 1. dans le header « Authorization: Bearer <token> » (clients de l'API) ;
// 2. sinon dans le cookie (front).
// Si un header est envoyé, c'est lui qui compte, même s'il est mal formé.
function getToken(req) {
  const header = req.get('Authorization');
  if (header) {
    const [scheme, token] = header.split(' ');
    return scheme === 'Bearer' && token ? token : null;
  }

  return req.cookies?.[authCookieName] ?? null;
}

// À placer avant toute route qui demande d'être connecté.
// Trouve le token (header ou cookie), le vérifie,
// puis met l'utilisateur connecté dans req.currentUser.
export async function authenticate(req, res, next) {
  const token = getToken(req);

  if (!token) {
    return unauthorized(res, 'Authentication required');
  }

  let payload;
  try {
    payload = jwt.verify(token, jwtSecret);
  } catch {
    // Signature fausse, token modifié ou expiré
    return unauthorized(res, 'Invalid or expired token');
  }

  // L'utilisateur a peut-être été supprimé depuis la création du token
  const user = await User.findById(payload.sub).exec();
  if (!user) {
    return unauthorized(res, 'Invalid or expired token');
  }

  req.currentUser = user;
  next();
}
