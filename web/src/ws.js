import { WSClientRoom } from 'wsmini';

// Une seule connexion WebSocket pour tout le front : le lobby, la salle
// d'attente et l'écran de jeu partagent la même connexion et la même room.
let client = null;
let currentRoom = null;

function wsUrl() {
  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${protocol}://${window.location.host}/ws`;
}

// Ouvre la connexion si elle ne l'est pas encore, sinon la réutilise.
// Le serveur met à jour les parties du joueur quand il crée, rejoint ou
// quitte une partie en REST : pas besoin de se reconnecter.
async function getClient() {
  if (!client) {
    client = new WSClientRoom(wsUrl());
    // Connexion coupée (serveur redémarré, réseau…) : on en rouvrira une
    client.on('close', () => {
      client = null;
      currentRoom = null;
    });
    try {
      await client.connect();
    } catch (err) {
      client = null;
      throw err;
    }
  }
  return client;
}

// Entre dans la room d'une partie (le nom de la room est l'id de la partie).
// À appeler APRÈS avoir créé ou rejoint la partie en REST.
export async function joinRoom(gameId) {
  if (currentRoom?.name === gameId) {
    return currentRoom;
  }
  const wsClient = await getClient();
  leaveRoom();
  currentRoom = await wsClient.roomCreateOrJoin(gameId);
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

// Erreurs envoyées par le serveur WebSocket (par ex. un start_game refusé :
// pas l'hôte, moins de 2 joueurs…). Elles n'arrivent pas dans un catch.
// Renvoie une fonction qui retire l'écouteur.
export function onWsError(callback) {
  if (!client) {
    return () => {};
  }
  const wsClient = client;
  wsClient.on('ws:error', callback);
  return () => wsClient.off('ws:error', callback);
}

// Ferme la connexion (par ex. à la déconnexion du joueur).
export function disconnect() {
  leaveRoom();
  client?.close();
  client = null;
}
