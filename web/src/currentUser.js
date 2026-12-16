// Utilisateur connecté, gardé dans le localStorage par l'écran de connexion.
// ⚠️ La clé doit être la même que celle de l'écran de connexion (Léa).
const STORAGE_KEY = 'user';

export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}
