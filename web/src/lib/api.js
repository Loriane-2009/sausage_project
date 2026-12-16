// Petit outil pour appeler l'API depuis le front.
//
// Le cookie de connexion (httpOnly) est envoyé tout seul par le navigateur,
// car le front et l'API ont la même adresse : rien à faire ici pour le token.

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * Appelle l'API et renvoie le JSON de la réponse.
 * En cas d'erreur (4xx, 5xx), lance une ApiError avec le message de l'API.
 *   await api('/api/users', { method: 'POST', body: { username } })
 */
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });

  // 204 No Content : pas de corps à lire
  const data = res.status === 204 ? null : await res.json().catch(() => null);

  if (!res.ok) {
    throw new ApiError(res.status, data?.message ?? 'Erreur inattendue');
  }

  return data;
}

// Maps (une par difficulté pour l'instant)
export async function getMaps() {
  const { data } = await api('/api/maps?pageSize=50');
  return data;
}

// Parties
export function createGame(mapId, maxPlayers) {
  return api('/api/games', { method: 'POST', body: { mapId, maxPlayers } });
}

export function getGame(id) {
  return api(`/api/games/${id}?include=map`);
}

export function startGame(id) {
  return api(`/api/games/${id}`, {
    method: 'PATCH',
    body: { status: 'playing' }
  });
}

// Cherche une partie en attente à partir de son code d'invitation
export async function findGameByCode(invitationCode) {
  const code = encodeURIComponent(invitationCode);
  const { data } = await api(`/api/games?invitationCode=${code}`);
  if (data.length === 0) {
    throw new ApiError(404, 'Aucune partie en attente avec ce code');
  }
  return data[0];
}

// Participations
export function joinGame(gameId, invitationCode) {
  return api(`/api/games/${gameId}/participations`, {
    method: 'POST',
    body: { invitationCode }
  });
}

export function leaveGame(gameId, userId) {
  return api(`/api/games/${gameId}/participations/${userId}`, {
    method: 'DELETE'
  });
}
