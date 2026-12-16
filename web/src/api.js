// Appels à l'API REST. Le front et l'API ont la même adresse,
// donc le cookie de connexion est envoyé automatiquement.

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function request(method, path, body) {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.message ?? `Erreur ${response.status}`
    );
  }
  return data;
}

// Maps (une par difficulté pour l'instant)
export async function getMaps() {
  const { data } = await request('GET', '/maps?pageSize=50');
  return data;
}

// Parties
export function createGame(mapId, maxPlayers) {
  return request('POST', '/games', { mapId, maxPlayers });
}

export function getGame(id) {
  return request('GET', `/games/${id}?include=map`);
}

export function startGame(id) {
  return request('PATCH', `/games/${id}`, { status: 'playing' });
}

// Cherche une partie en attente à partir de son code d'invitation
export async function findGameByCode(invitationCode) {
  const code = encodeURIComponent(invitationCode);
  const { data } = await request('GET', `/games?invitationCode=${code}`);
  if (data.length === 0) {
    throw new ApiError(404, 'Aucune partie en attente avec ce code');
  }
  return data[0];
}

// Participations
export function joinGame(gameId, invitationCode) {
  return request('POST', `/games/${gameId}/participations`, {
    invitationCode
  });
}

export function leaveGame(gameId, userId) {
  return request('DELETE', `/games/${gameId}/participations/${userId}`);
}
