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
