# Sausage

Jeu mobile inspiré de Snake, en solo et en multijoueur.
Projet de groupe des cours ArchiOWeb et DevMobil, HEIG-VD.

## Liens

- API en production : https://mon-api-archioweb.onrender.com/
- Spécification OpenAPI : [`api/openapi.yml`](api/openapi.yml)
- Documentation des routes : https://mon-api-archioweb.onrender.com/api-docs

## Structure

- `api/` : l'API REST (Express 5, MongoDB avec Mongoose)
- `web/` : le front (PWA), à venir

```
api/
├── openapi.yml        documentation de l'API
├── src/
│   ├── app.js         configuration d'Express et gestion des erreurs
│   ├── server.js      point d'entrée
│   ├── config.js      lecture des variables d'environnement
│   ├── constant.js    taille de la grille, obstacles par difficulté
│   ├── seed.js        crée l'admin et les maps par défaut
│   ├── routes/
│   ├── controllers/
│   ├── models/        User, GameMap, Game
│   ├── middlewares/   authentification, droits, validation des id
│   └── lib/           pagination, rangs, code d'invitation…
└── tests/             tests d'intégration et tests unitaires (tests/unit)
```

## Prérequis

- Node.js 26 (22.9 et 24 fonctionnent aussi)
- MongoDB 8 en local sur `mongodb://127.0.0.1:27017`

## Installation

```bash
git clone https://github.com/Loriane-2009/sausage_project.git
cd sausage_project/api
npm ci
cp .env.example .env
```

Dans `.env`, remplir `ADMIN_PASSWORD`, puis :

```bash
npm run seed   # crée l'admin et les 3 maps par défaut (Prairie, Forêt, Labyrinthe)
npm run dev
```

L'API répond sur http://localhost:3000.

## Scripts (dans `api/`)

| Commande               | Effet                                                                        |
| ---------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`          | lance l'API et la redémarre à chaque modification                            |
| `npm start`            | lance l'API                                                                  |
| `npm run seed`         | crée l'admin et les maps par défaut                                          |
| `npm test`             | lance les tests sur la base `sausage-test`, avec couverture minimale de 75 % |
| `npm run format`       | formate le code avec Prettier                                                |
| `npm run format:check` | vérifie le formatage                                                         |

## Variables d'environnement

| Variable         | Rôle                                               | Par défaut                    |
| ---------------- | -------------------------------------------------- | ----------------------------- |
| `PORT`           | port de l'API                                      | `3000`                        |
| `DATABASE_URL`   | URL de la base MongoDB                             | `mongodb://127.0.0.1/sausage` |
| `JWT_SECRET`     | secret pour signer les tokens (obligatoire)        | —                             |
| `ADMIN_USERNAME` | nom de l'admin créé par le seed                    | `admin`                       |
| `ADMIN_EMAIL`    | e-mail de l'admin créé par le seed                 | `admin@sausage.local`         |
| `ADMIN_PASSWORD` | mot de passe de l'admin (obligatoire pour le seed) | —                             |

Les tests utilisent `api/.env.test` (base `sausage-test`).

## Intégration continue

GitHub Actions lance les tests (`test.yml`) et vérifie le formatage Prettier (`format.yml`).

## Déploiement

`main` est déployée sur Render, avec une base MongoDB Atlas.
`DATABASE_URL` et `JWT_SECRET` sont définies dans les réglages du service Render.

## Équipe

Loriane, Ana, Lilou, Léa
