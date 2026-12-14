import jwt from 'jsonwebtoken';
import { WSServerRoomManager } from 'wsmini';

import { jwtSecret } from './config.js';
import { getTokenFromCookieHeader } from './lib/authCookie.js';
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
    return { userId: user.id, username: user.username };
  } catch {
    return false;
  }
}

export function startWsServer(server) {
  const wsServer = new WSServerRoomManager({
    authCallback: authenticateSocket,
    logLevel: 'error'
  });

  wsServer.addRpc('ping', (data, clientMeta) => ({
    pong: true,
    username: clientMeta.username
  }));

  wsServer.start({ server, path: '/ws' });
  return wsServer;
}
