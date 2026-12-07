import createError from 'http-errors';

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

// Vrai si la valeur est un identifiant MongoDB valide (24 caractères hexadécimaux)
export function isObjectId(value) {
  return typeof value === 'string' && OBJECT_ID.test(value);
}

// Un id mal formé dans l'URL = une ressource qui n'existe pas
export function validateObjectId(req, res, next, id) {
  if (!isObjectId(id)) {
    return next(createError(404, 'Ressource introuvable'));
  }
  next();
}
