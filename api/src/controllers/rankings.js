import createError from 'http-errors';

import { parsePagination } from '../lib/pagination.js';
import Game from '../models/game.js';
import GameMap from '../models/GameMap.js';
import User from '../models/user.js';

export async function listRankings(req, res) {
  const { page, pageSize } = parsePagination(req.query);
  const { difficulty } = req.query;

  const pipeline = [{ $match: { status: 'finished' } }];

  if (difficulty !== undefined) {
    const allowed = GameMap.schema.path('difficulty').enumValues;
    if (typeof difficulty !== 'string' || !allowed.includes(difficulty)) {
      throw createError(422, `Difficulté invalide (${allowed.join(', ')})`);
    }
    pipeline.push(
      {
        $lookup: {
          from: GameMap.collection.name,
          localField: 'map',
          foreignField: '_id',
          as: 'map'
        }
      },
      { $match: { 'map.difficulty': difficulty } }
    );
  }

  pipeline.push(
    { $unwind: '$participations' },
    { $match: { 'participations.score': { $ne: null } } },
    {
      $group: {
        _id: '$participations.user',
        bestScore: { $max: '$participations.score' }
      }
    },
    {
      $lookup: {
        from: User.collection.name,
        localField: '_id',
        foreignField: '_id',
        as: 'user'
      }
    },
    { $unwind: '$user' },
    {
      $setWindowFields: {
        sortBy: { bestScore: -1 },
        output: { rank: { $rank: {} } }
      }
    },
    { $sort: { rank: 1, 'user.username': 1 } },
    {
      $facet: {
        total: [{ $count: 'count' }],
        data: [
          { $skip: (page - 1) * pageSize },
          { $limit: pageSize },
          {
            $project: {
              _id: 0,
              rank: 1,
              userId: '$_id',
              username: '$user.username',
              bestScore: 1
            }
          }
        ]
      }
    }
  );

  const [result] = await Game.aggregate(pipeline);
  const total = result.total[0]?.count ?? 0;

  res.send({ page, pageSize, total, data: result.data });
}
