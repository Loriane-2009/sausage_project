import { WSClientRoom } from 'wsmini';

// Une seule connexion WebSocket pour tout le front : le lobby, la salle
// d'attente et l'écran de jeu partagent la même room.
let client = null;
let currentRoom = null;

function wsUrl() {
  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${protocol}://${window.location.host}/ws`;
}

// Ferme la connexion actuelle (et quitte la room).
export function disconnect() {
  currentRoom = null;
  client?.close();
  client = null;
}

// Entre dans la room d'une partie (le nom de la room est l'id de la partie).
// À appeler APRÈS avoir créé ou rejoint la partie en REST : le serveur
// calcule la liste des parties du joueur au moment de la connexion,
// donc on ouvre toujours une nouvelle connexion ici.
export async function joinRoom(gameId) {
  if (currentRoom?.name === gameId) {
    return currentRoom;
  }
  disconnect();
  client = new WSClientRoom(wsUrl());
  await client.connect();
  currentRoom = await client.roomCreateOrJoin(gameId);
  return currentRoom;
}

// Room actuelle (null si on n'est dans aucune partie).
// L'écran de jeu l'utilise pour recevoir le state et envoyer les directions.
export function getCurrentRoom() {
  return currentRoom;
}

export function leaveRoom() {
  currentRoom?.leave();
  currentRoom = null;
}
