import jwt from 'jsonwebtoken';
import { WSServerRoomManager } from 'wsmini';

import { jwtSecret } from './config.js';
import GameRoom from './game/gameRoom.js';
import { getTokenFromCookieHeader } from './lib/authCookie.js';
import Game from './models/game.js';
import User from './models/user.js';

async function authenticateSocket(token, request) {
  // Token envoyé par le client WsMini, sinon cookie du navigateur (front)
  const jwtToken = token ?? getTokenFromCookieHeader(request.headers.cookie);
  try {
    const payload = jwt.verify(jwtToken, jwtSecret);
    const user = await User.findById(payload.sub);
    if (!user) {
      return false;
    }
    const games = await Game.find(
      { 'participations.user': user._id, status: 'waiting' },
      'host'
    );
    return {
      userId: user.id,
      username: user.username,
      gameIds: games.map(game => game.id),
      hostedGameIds: games
        .filter(game => game.host.equals(user._id))
        .map(game => game.id)
    };
  } catch {
    return false;
  }
}

export function startWsServer(server) {
  const wsServer = new WSServerRoomManager({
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
