// Qui est connecté ?
//
// Le token reste dans le cookie httpOnly (illisible ici, c'est voulu).
// On garde seulement l'utilisateur ({ id, username, role… }) dans le
// localStorage, pour l'afficher et savoir si quelqu'un est connecté.

import { ref } from 'vue';

import { api } from './api.js';

const STORAGE_KEY = 'sausage-user';

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

// Utilisateur connecté, partagé par toutes les pages (null si déconnecté)
export const currentUser = ref(readStoredUser());

function setUser(user) {
  currentUser.value = user;
  if (user) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

// Connexion : le serveur pose le cookie et renvoie l'utilisateur
export async function login(username, password) {
  const { user } = await api('/api/auth/session', {
    method: 'POST',
    body: { username, password }
  });
  setUser(user);
  return user;
}

// Inscription, puis connexion directe avec les mêmes identifiants
export async function register(username, email, password) {
  await api('/api/users', {
    method: 'POST',
    body: { username, email, password }
  });
  return login(username, password);
}

// Déconnexion : le serveur efface le cookie
export async function logout() {
  try {
    await api('/api/auth/session', { method: 'DELETE' });
  } finally {
    setUser(null);
  }
}

// À appeler quand l'API répond 401 (cookie expiré) : on oublie l'utilisateur
export function forgetUser() {
  setUser(null);
}

// Après une modification du profil : on garde la nouvelle version
export function rememberUser(user) {
  setUser(user);
}
