import createError from 'http-errors';

import { generateInvitationCode } from '../lib/invitationCode.js';
import { refreshUserGames } from '../ws.js';
import { parsePagination } from '../lib/pagination.js';
import { isObjectId } from '../middlewares/validateObjectId.js';
import Game from '../models/game.js';
import GameMap from '../models/GameMap.js';

const MAX_ATTEMPTS = 5;

function isAdmin(user) {
  return user.role === 'admin';
}

// Cherche une partie, ou renvoie une erreur 404.
// withMap : remplace l'id de la map par la map complète.
async function findGameOr404(id, { withMap = false } = {}) {
  let query = Game.findById(id);
  if (withMap) {
    query = query.populate('map');
  }
  const game = await query;
  if (!game) {
    throw createError(404, 'Partie introuvable');
  }
  return game;
}

// POST /api/games — créer une partie
export async function createGame(req, res) {
  const { mapId, maxPlayers } = req.body ?? {};

  if (!isObjectId(mapId)) {
    throw createError(
      422,
      'mapId est obligatoire et doit être un identifiant valide'
    );
  }
  if (!Number.isInteger(maxPlayers) || maxPlayers < 2 || maxPlayers > 4) {
    throw createError(422, 'maxPlayers doit être un entier entre 2 et 4');
  }

  // La map doit exister
  const map = await GameMap.findById(mapId).exec();
  if (!map) {
    throw createError(404, "La map n'existe pas");
  }

  // L'hôte est l'utilisateur connecté, jamais une valeur envoyée par le client
  const hostId = req.currentUser._id;

  // Le code d'invitation doit être unique : en cas de collision (très rare),
  // on en génère un autre.
  let game = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS && !game; attempt++) {
    try {
      game = await Game.create({
        map: map._id,
        host: hostId,
        invitationCode: generateInvitationCode(),
        maxPlayers,
        participations: [{ user: hostId }]
      });
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }
  if (!game) {
    throw new Error("Impossible de générer un code d'invitation unique");
  }

  await refreshUserGames(hostId);

  res.status(201).location(`/api/games/${game._id}`).send(game);
}

// GET /api/games/:id — détail d'une partie
export async function getGame(req, res) {
  // ?include=map permet de récupérer la map complète au lieu de son id
  const game = await findGameOr404(req.params.id, {
    withMap: req.query.include === 'map'
  });

  // Seuls les participants et les admins peuvent voir la partie
  const isParticipant = game.participations.some(p =>
    p.user.equals(req.currentUser._id)
  );
  if (!isParticipant && !isAdmin(req.currentUser)) {
    throw createError(403, "Tu n'as pas accès à cette partie");
  }

  await game.populate('participations.user', 'username');

  res.send(game);
}

// GET /api/games — liste paginée des parties
export async function listGames(req, res) {
  const { userId, invitationCode, status } = req.query;
  const { page, pageSize } = parsePagination(req.query);

  // Recherche par code d'invitation : infos minimales, partie en attente seulement
  if (invitationCode !== undefined) {
    if (typeof invitationCode !== 'string' || invitationCode === '') {
      throw createError(422, "Code d'invitation invalide");
    }
    const found = await Game.find({
      invitationCode: invitationCode.toUpperCase(),
      status: 'waiting'
    }).populate('map');

    const data = found.map(game => ({
      id: game.id,
      difficulty: game.map?.difficulty,
      playerCount: game.participations.length,
      maxPlayers: game.maxPlayers
    }));
    return res.send({ page, pageSize, total: data.length, data });
  }

  const filter = {};

  if (status !== undefined) {
    const allowed = Game.schema.path('status').enumValues;
    if (typeof status !== 'string' || !allowed.includes(status)) {
      throw createError(422, `Statut invalide (${allowed.join(', ')})`);
    }
    filter.status = status;
  }

  const admin = isAdmin(req.currentUser);
  let targetUserId;
  if (userId !== undefined) {
    if (!isObjectId(userId)) {
      throw createError(422, 'userId invalide');
    }
    // On ne peut voir que son propre historique, sauf si on est admin
    if (!admin && userId !== req.currentUser.id) {
      throw createError(403, 'Tu ne peux voir que tes propres parties');
    }
    targetUserId = userId;
  } else if (!admin) {
    // Sans filtre, un utilisateur normal voit seulement ses parties
    targetUserId = req.currentUser.id;
  }
  if (targetUserId) {
    filter['participations.user'] = targetUserId;
  }

  const [data, total] = await Promise.all([
    Game.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize),
    Game.countDocuments(filter)
  ]);

  res.send({ page, pageSize, total, data });
}

// PATCH /api/games/:id — l'hôte lance la partie
export async function updateGame(req, res) {
  const game = await findGameOr404(req.params.id);

  // Seul l'hôte peut changer le statut
  if (!game.host.equals(req.currentUser._id)) {
    throw createError(403, "Seul l'hôte peut lancer la partie");
  }

  // Le seul changement autorisé : passer à "playing"
  if (req.body?.status !== 'playing') {
    throw createError(422, 'Le statut doit être "playing"');
  }

  // On ne peut lancer qu'une partie en attente
  if (game.status !== 'waiting') {
    throw createError(409, 'La partie a déjà été lancée');
  }

  game.status = 'playing';
  await game.save();

  res.send(game);
}

// DELETE /api/games/:id — supprimer une partie
export async function deleteGame(req, res) {
  const game = await findGameOr404(req.params.id);

  const isHost = game.host.equals(req.currentUser._id);
  const admin = isAdmin(req.currentUser);

  // Seuls l'hôte et les admins peuvent supprimer
  if (!isHost && !admin) {
    throw createError(403, 'Tu ne peux pas supprimer cette partie');
  }

  // Un hôte ne peut supprimer qu'une partie encore en attente
  if (!admin && game.status !== 'waiting') {
    throw createError(409, 'Impossible de supprimer une partie déjà lancée');
  }

  await game.deleteOne();
  await Promise.all(game.participations.map(p => refreshUserGames(p.user)));

  res.status(204).send();
}
