<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import { createGame, findGameByCode, getMaps, joinGame } from '../api.js';
import { getCurrentUser } from '../currentUser.js';
import { DIFFICULTY_LABELS, DIFFICULTY_ORDER } from '../difficulties.js';
import { joinRoom } from '../ws.js';

const router = useRouter();
const user = getCurrentUser();

const maps = ref([]);
const selectedMapId = ref(null);
const maxPlayers = ref(4);
const invitationCode = ref('');
const error = ref('');
const busy = ref(false);

// Maps triées de la plus facile à la plus difficile
const sortedMaps = computed(() =>
  [...maps.value].sort(
    (a, b) =>
      DIFFICULTY_ORDER.indexOf(a.difficulty) -
      DIFFICULTY_ORDER.indexOf(b.difficulty)
  )
);

// Gère les erreurs : retour à la connexion si on n'est plus connecté
function handleError(err) {
  if (err.status === 401) {
    router.push({ name: 'login' });
    return;
  }
  error.value = err.message;
}

// Entre dans la room WebSocket puis va dans la salle d'attente
async function goToWaitingRoom(gameId) {
  await joinRoom(gameId);
  router.push({ name: 'waiting-room', params: { id: gameId } });
}

async function onCreate() {
  error.value = '';
  busy.value = true;
  try {
    const game = await createGame(selectedMapId.value, maxPlayers.value);
    await goToWaitingRoom(game.id);
  } catch (err) {
    handleError(err);
  } finally {
    busy.value = false;
  }
}

async function onJoin() {
  const code = invitationCode.value.trim().toUpperCase();
  if (!code) {
    error.value = "Entre un code d'invitation";
    return;
  }
  error.value = '';
  busy.value = true;
  try {
    const game = await findGameByCode(code);
    await joinGame(game.id, code);
    await goToWaitingRoom(game.id);
  } catch (err) {
    handleError(err);
  } finally {
    busy.value = false;
  }
}

onMounted(async () => {
  try {
    maps.value = await getMaps();
    selectedMapId.value = sortedMaps.value[0]?.id ?? null;
  } catch (err) {
    handleError(err);
  }
});
</script>

<template>
  <header>
    <h1>Sausage</h1>
    <span v-if="user">{{ user.username }}</span>
  </header>

  <section>
    <h2>Choisis ta map</h2>
    <p>Plus il y a d’obstacles, plus c’est difficile.</p>

    <ul>
      <li v-for="map in sortedMaps" :key="map.id">
        <label>
          <input
            v-model="selectedMapId"
            type="radio"
            name="map"
            :value="map.id"
          />
          <strong>{{ map.name }}</strong>
          {{ DIFFICULTY_LABELS[map.difficulty] }} ·
          {{ map.obstacles.length }} obstacles
        </label>
      </li>
    </ul>

    <fieldset>
      <legend>Joueurs max</legend>
      <label v-for="n in [2, 3, 4]" :key="n">
        <input v-model="maxPlayers" type="radio" name="maxPlayers" :value="n" />
        {{ n }}
      </label>
    </fieldset>

    <button :disabled="busy || !selectedMapId" @click="onCreate">
      Créer la partie
    </button>
  </section>

  <p>ou</p>

  <form @submit.prevent="onJoin">
    <label>
      Code d’invitation
      <input v-model="invitationCode" placeholder="K7Q2M9" maxlength="6" />
    </label>
    <button type="submit" :disabled="busy">Rejoindre</button>
  </form>

  <p v-if="error" role="alert">{{ error }}</p>
</template>
