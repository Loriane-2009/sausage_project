import { createRouter, createWebHashHistory } from 'vue-router';

import LoginView from '../views/LoginView.vue';
import LobbyView from '../views/LobbyView.vue';
import GameView from '../views/GameView.vue';
import WaitingRoomView from '../views/WaitingRoomView.vue';
import ResultsView from '../views/ResultsView.vue';
import RankingView from '../views/RankingView.vue';

// Mode « hash » (adresses en /#/lobby) : Express n'a qu'à servir index.html,
// et recharger une page ne tombe jamais sur un 404 de l'API.
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/connexion' },
    { path: '/connexion', name: 'login', component: LoginView },
    { path: '/lobby', name: 'lobby', component: LobbyView },
    {
      path: '/salle/:id',
      name: 'waiting-room',
      component: WaitingRoomView
    },
    { path: '/jeu', name: 'game', component: GameView },
    { path: '/resultats', name: 'results', component: ResultsView },
    { path: '/classement', name: 'ranking', component: RankingView }
  ]
});

export default router;
