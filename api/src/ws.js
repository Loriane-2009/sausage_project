import jwt from 'jsonwebtoken';
import { WSServerRoomManager } from 'wsmini';

import { jwtSecret } from './config.js';
import GameRoom from './game/gameRoom.js';
import { getTokenFromCookieHeader } from './lib/authCookie.js';
import Game from './models/game.js';
import User from './models/user.js';

let wsServer = null;

async function loadUserGames(userId) {
  const games = await Game.find(
    { 'participations.user': userId, status: 'waiting' },
    'host'
  );
  return {
    gameIds: games.map(game => game.id),
    hostedGameIds: games
      .filter(game => game.host.equals(userId))
      .map(game => game.id)
  };
}

async function authenticateSocket(token, request) {
  // Token envoyé par le client WsMini, sinon cookie du navigateur (front)
  const jwtToken = token ?? getTokenFromCookieHeader(request.headers.cookie);
  try {
    const payload = jwt.verify(jwtToken, jwtSecret);
    const user = await User.findById(payload.sub);
    if (!user) {
      return false;
    }
    const games = await loadUserGames(user._id);
    return { userId: user.id, username: user.username, ...games };
  } catch {
    return false;
  }
}

// Appelée par l'API quand un joueur crée, rejoint ou quitte une partie :
// met à jour ses connexions WebSocket déjà ouvertes.
export async function refreshUserGames(userId) {
  if (!wsServer) {
    return;
  }
  const userClients = [...wsServer.clients.values()].filter(
    clientMeta => clientMeta.userId === String(userId)
  );
  if (userClients.length === 0) {
    return;
  }
  const games = await loadUserGames(userId);
  for (const clientMeta of userClients) {
    Object.assign(clientMeta, games);
  }
}

export function startWsServer(server) {
  wsServer = new WSServerRoomManager({
    authCallback: authenticateSocket,
    roomClass: GameRoom,
    maxUsersByRoom: 4,
    usersCanListRooms: false,
    logLevel: 'error'
  });

  wsServer.addRpc('ping', (data, clientMeta) => ({
    pong: true,
    username: clientMeta.username
  }));

  wsServer.start({ server, path: '/ws' });
  return wsServer;
}
