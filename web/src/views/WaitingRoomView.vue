<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { getGame, leaveGame, startGame } from '../api.js';
import { getCurrentUser } from '../currentUser.js';
import { DIFFICULTY_LABELS } from '../difficulties.js';
import { joinRoom, leaveRoom } from '../ws.js';

const route = useRoute();
const router = useRouter();
const user = getCurrentUser();
const gameId = route.params.id;

const game = ref(null);
const players = ref([]);
const error = ref('');
const busy = ref(false);
let room = null;

// Fonctions qui retirent les écouteurs de la room quand on quitte la page
const removeListeners = [];

const isHost = computed(() => game.value?.host === user?.id);
const emptySlots = computed(() =>
  Math.max((game.value?.maxPlayers ?? 0) - players.value.length, 0)
);

function handleError(err) {
  if (err.status === 401) {
    router.push({ name: 'login' });
    return;
  }
  error.value = err.message;
}

async function onStart() {
  error.value = '';
  busy.value = true;
  try {
    // La partie passe en "playing" dans la base (plus personne ne peut la
    // rejoindre en REST), puis le serveur WebSocket lance la boucle de jeu.
    await startGame(gameId);
    room.sendCmd('start_game');
  } catch (err) {
    handleError(err);
  } finally {
    busy.value = false;
  }
}

async function onLeave() {
  error.value = '';
  busy.value = true;
  try {
    // Si l'hôte quitte, l'API supprime la partie
    await leaveGame(gameId, user.id);
    leaveRoom();
    router.push({ name: 'lobby' });
  } catch (err) {
    handleError(err);
  } finally {
    busy.value = false;
  }
}

onMounted(async () => {
  try {
    game.value = await getGame(gameId);
    // Normalement on arrive déjà dans la room depuis le lobby ;
    // après un rechargement de la page, on y entre à nouveau.
    room = await joinRoom(gameId);

    // Liste des joueurs (envoyée à chaque arrivée ou départ)
    removeListeners.push(
      room.onClients(clients => {
        players.value = clients;
      })
    );

    // Le premier state reçu veut dire que la partie a commencé
    removeListeners.push(
      room.onMessage(() => {
        if (route.name === 'waiting-room') {
          router.push({ name: 'game' });
        }
      })
    );
  } catch (err) {
    handleError(err);
  }
});

onUnmounted(() => {
  // On garde la room (l'écran de jeu en a besoin), on retire seulement
  // les écouteurs de cette page.
  removeListeners.forEach(remove => remove());
});
</script>

<template>
  <header>
    <RouterLink :to="{ name: 'lobby' }">←</RouterLink>
    <h1>Salle d’attente</h1>
  </header>

  <template v-if="game">
    <section>
      <p>Code de la partie</p>
      <p>
        <strong>{{ game.invitationCode }}</strong>
      </p>
      <p>Partage-le à tes ami·e·s</p>
    </section>

    <section v-if="game.map">
      <strong>{{ game.map.name }}</strong>
      <p>
        {{ DIFFICULTY_LABELS[game.map.difficulty] }} ·
        {{ game.map.obstacles.length }} obstacles
      </p>
    </section>

    <section>
      <h2>Joueurs</h2>
      <span>{{ players.length }} / {{ game.maxPlayers }}</span>

      <ul>
        <li v-for="player in players" :key="player.userId">
          {{ player.username }}
          <span v-if="player.userId === game.host">Hôte</span>
        </li>
        <li v-for="n in emptySlots" :key="`vide-${n}`">
          En attente d’un joueur…
        </li>
      </ul>
    </section>

    <button
      v-if="isHost"
      :disabled="busy || players.length < 2"
      @click="onStart"
    >
      Lancer la partie
    </button>
    <button :disabled="busy" @click="onLeave">Quitter la salle</button>
  </template>

  <p v-if="error" role="alert">{{ error }}</p>
</template>
