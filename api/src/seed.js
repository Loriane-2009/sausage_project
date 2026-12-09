import bcrypt from 'bcrypt';
import mongoose from 'mongoose';

import GameMap from './models/GameMap.js';
import User from './models/user.js';

const databaseUrl = process.env.DATABASE_URL ?? 'mongodb://127.0.0.1/sausage';
const adminUsername = process.env.ADMIN_USERNAME ?? 'admin';
const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@sausage.local';
const adminPassword = process.env.ADMIN_PASSWORD;

// Une map par difficulté (2, 4 et 6 obstacles, tous dans la grille)
const DEFAULT_MAPS = [
  {
    name: 'Prairie',
    difficulty: 'easy',
    obstacles: [
      { x: 5, y: 5 },
      { x: 14, y: 14 }
    ]
  },
  {
    name: 'Forêt',
    difficulty: 'medium',
    obstacles: [
      { x: 4, y: 4 },
      { x: 15, y: 4 },
      { x: 4, y: 15 },
      { x: 15, y: 15 }
    ]
  },
  {
    name: 'Labyrinthe',
    difficulty: 'hard',
    obstacles: [
      { x: 3, y: 3 },
      { x: 16, y: 3 },
      { x: 3, y: 16 },
      { x: 16, y: 16 },
      { x: 9, y: 6 },
      { x: 10, y: 13 }
    ]
  }
];

if (!adminPassword) {
  console.error("ADMIN_PASSWORD est obligatoire pour créer l'admin");
  process.exit(1);
}

await mongoose.connect(databaseUrl);

try {
  const existing = await User.findOne({ username: adminUsername }).exec();

  if (existing) {
    console.log(`L'admin "${adminUsername}" existe déjà, rien à faire`);
  } else {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await User.create({
      username: adminUsername,
      email: adminEmail,
      passwordHash,
      role: 'admin'
    });
    console.log(`Admin "${adminUsername}" créé`);
  }

  // On ne recrée pas une map qui existe déjà : le seed peut être relancé
  for (const map of DEFAULT_MAPS) {
    const exists = await GameMap.exists({ name: map.name });
    if (exists) {
      console.log(`La map "${map.name}" existe déjà, rien à faire`);
    } else {
      await GameMap.create(map);
      console.log(`Map "${map.name}" créée`);
    }
  }
} finally {
  await mongoose.disconnect();
}
