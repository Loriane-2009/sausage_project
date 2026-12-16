import { WSServerError, WSServerGameRoom } from 'wsmini';

export default class GameRoom extends WSServerGameRoom {
  onCreate() {
    this.started = false;
    this.tickCount = 0;
    this.setSimulationPerSec(10);
    this.setPatchPerSec(10);
  }

  onJoin(msg, clientMeta) {
    if (!clientMeta.gameIds.includes(this.name)) {
      throw new WSServerError('Tu ne participes pas à cette partie');
    }
    if (this.started) {
      throw new WSServerError('La partie a déjà commencé');
    }
    return {};
  }

  onSendClient(clientMeta) {
    return { userId: clientMeta.userId, username: clientMeta.username };
  }

  onCmdStart_game(msg, clientMeta) {
    if (!clientMeta.hostedGameIds.includes(this.name)) {
      throw new WSServerError("Seul l'hôte peut lancer la partie");
    }
    if (this.started) {
      throw new WSServerError('La partie a déjà commencé');
    }
    this.started = true;
    this.startMainLoop();
  }

  onTick() {
    this.tickCount += 1;
  }

  onPatch() {
    return {
      tick: this.tickCount,
      food: { x: 10, y: 10 },
      snakes: this.clients.map((clientMeta, index) => ({
        userId: clientMeta.userId,
        username: clientMeta.username,
        body: [{ x: 2, y: 2 + index * 4 }],
        alive: true,
        score: 0
      }))
    };
  }
}
