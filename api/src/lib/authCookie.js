// Réglages du cookie qui contient le JWT, utilisés par le front.
//
// Les clients de l'API (Postman, tests, /api-docs) envoient le token dans le
// header Authorization. Le front, lui, reçoit le même token dans ce cookie :
// le navigateur l'envoie tout seul à chaque requête (API et WebSocket).

export const authCookieName = 'token';

// Même durée que le JWT (7 jours), en millisecondes
export const authCookieMaxAge = 7 * 24 * 60 * 60 * 1000;

/**
 * Options du cookie.
 * - httpOnly : le JavaScript du navigateur ne peut pas le lire (protège
 *   le token si un script malveillant est injecté dans la page).
 * - secure : envoyé seulement en https. req.secure vaut true sur Render
 *   (https) et false en local (http), donc ça marche dans les deux cas.
 * - sameSite strict : le navigateur ne l'envoie pas depuis un autre site
 *   (protège contre les fausses requêtes venant d'un site piégé).
 */
export function authCookieOptions(req) {
  return {
    httpOnly: true,
    secure: req.secure,
    sameSite: 'strict',
    path: '/'
  };
}

/**
 * Lit le token dans un header Cookie brut (« a=1; token=xyz »).
 * Sert au WebSocket, qui reçoit la requête de connexion sans passer
 * par Express ni cookie-parser.
 */
export function getTokenFromCookieHeader(cookieHeader) {
  for (const part of (cookieHeader ?? '').split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === authCookieName && rest.length > 0) {
      return decodeURIComponent(rest.join('='));
    }
  }

  return null;
}
