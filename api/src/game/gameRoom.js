import { WSServerError, WSServerGameRoom } from 'wsmini';

import { TICKS_PER_SECOND } from '../constant.js';
import { computeRanks } from '../lib/ranks.js';
import Game from '../models/game.js';
import {
  changeDirection,
  createGame,
  DIRECTIONS,
  MIN_PLAYERS,
  tick
} from './engine.js';

export default class GameRoom extends WSServerGameRoom {
  onCreate() {
    this.started = false;
    this.state = null;
    this.usernames = new Map();
    this.setSimulationPerSec(TICKS_PER_SECOND);
    this.setPatchPerSec(TICKS_PER_SECOND);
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
    if (this.clients.length < MIN_PLAYERS) {
      throw new WSServerError(`Il faut au moins ${MIN_PLAYERS} joueurs`);
    }
    this.started = true;
    this.usernames = new Map(
      this.clients.map(player => [player.userId, player.username])
    );
    this.launch().catch(error => this.wsServer.log(error.message, 'error'));
  }

  onCmdDirection(msg, clientMeta) {
    if (!this.state) {
      throw new WSServerError("La partie n'a pas commencé");
    }
    if (!Object.hasOwn(DIRECTIONS, msg?.dir)) {
      throw new WSServerError('Direction inconnue');
    }
    this.state = changeDirection(this.state, clientMeta.userId, msg.dir);
  }

  async launch() {
    const game = await Game.findOneAndUpdate(
      { _id: this.name, status: 'waiting' },
      { status: 'playing' },
      { returnDocument: 'after' }
    ).populate('map', 'obstacles');
    if (!game) {
      throw new Error(`Partie ${this.name} introuvable ou déjà lancée`);
    }
    this.state = createGame({
      playerIds: [...this.usernames.keys()],
      obstacles: game.map.obstacles
    });
    this.startMainLoop();
  }

  onTick() {
    this.state = tick(this.state);
    if (this.state.status === 'finished' && this.isRunning) {
      this.stopMainLoop();
      this.broadcast(this.onPatch());
      this.finish().catch(error => this.wsServer.log(error.message, 'error'));
    }
  }

  onPatch() {
    return {
      tick: this.state.tick,
      food: this.state.food,
      obstacles: this.state.obstacles,
      snakes: this.state.snakes.map(snake => ({
        userId: snake.id,
        username: this.usernames.get(snake.id),
        body: snake.body,
        alive: snake.alive,
        score: snake.score
      }))
    };
  }

  async finish() {
    const ranked = computeRanks(
      this.state.snakes.map(snake => ({ user: snake.id, score: snake.score }))
    ).sort((a, b) => a.rank - b.rank);

    const game = await Game.findById(this.name);
    for (const participation of game.participations) {
      const result = ranked.find(r => r.user === participation.user.toString());
      if (result) {
        participation.score = result.score;
        participation.rank = result.rank;
      }
    }
    game.status = 'finished';
    await game.save();

    this.broadcastCmd('end', {
      results: ranked.map(result => ({
        userId: result.user,
        username: this.usernames.get(result.user),
        score: result.score,
        rank: result.rank
      }))
    });
  }
}
