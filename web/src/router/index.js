import { createRouter, createWebHashHistory } from 'vue-router';

import { currentUser } from '../lib/auth.js';
import LoginView from '../views/LoginView.vue';
import RegisterView from '../views/RegisterView.vue';
import LobbyView from '../views/LobbyView.vue';
import GameView from '../views/GameView.vue';
import WaitingRoomView from '../views/WaitingRoomView.vue';
import ResultsView from '../views/ResultsView.vue';
import RankingView from '../views/RankingView.vue';
import ProfileView from '../views/ProfileView.vue';

// Mode « hash » (adresses en /#/lobby) : Express n'a qu'à servir index.html,
// et recharger une page ne tombe jamais sur un 404 de l'API.
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/connexion' },
    {
      path: '/connexion',
      name: 'login',
      component: LoginView,
      meta: { public: true }
    },
    {
      path: '/inscription',
      name: 'register',
      component: RegisterView,
      meta: { public: true }
    },
    { path: '/lobby', name: 'lobby', component: LobbyView },
    {
      path: '/salle/:id',
      name: 'waiting-room',
      component: WaitingRoomView
    },
    { path: '/jeu', name: 'game', component: GameView },
    { path: '/resultats', name: 'results', component: ResultsView },
    { path: '/classement', name: 'ranking', component: RankingView },
    { path: '/profil', name: 'profile', component: ProfileView }
  ]
});

// Pages réservées aux joueurs connectés : sinon, retour à la connexion.
// Déjà connecté·e ? Connexion et inscription renvoient au lobby.
router.beforeEach(to => {
  if (!to.meta.public && !currentUser.value) {
    return '/connexion';
  }
  if (to.meta.public && currentUser.value) {
    return '/lobby';
  }
});

export default router;
