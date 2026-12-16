<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import { createGame, findGameByCode, getMaps, joinGame } from '../lib/api.js';
import DifficultyBadge from '../components/DifficultyBadge.vue';
import MapThumbnail from '../components/MapThumbnail.vue';
import { currentUser, forgetUser } from '../lib/auth.js';
import { DIFFICULTY_ORDER } from '../difficulties.js';
import { joinRoom } from '../ws.js';

const router = useRouter();
const user = currentUser.value;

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
    // Cookie expiré : on oublie l'utilisateur, sinon le router renvoie au lobby
    forgetUser();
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
  <div class="ecran">
    <header class="haut">
      <span class="logo">Sausage</span>
      <span v-if="user" class="pastille">{{ user.username }}</span>
    </header>

    <section class="bloc">
      <div>
        <h1 class="titre grand">Choisis ta map</h1>
        <p class="texte-doux">Plus il y a d’obstacles, plus c’est difficile.</p>
      </div>

      <div class="maps" role="radiogroup" aria-label="Map">
        <label
          v-for="map in sortedMaps"
          :key="map.id"
          class="carte-map"
          :class="{ choisie: selectedMapId === map.id }"
        >
          <input
            v-model="selectedMapId"
            class="visuellement-cache"
            type="radio"
            name="map"
            :value="map.id"
          />
          <MapThumbnail :map="map" />
          <span class="infos">
            <span class="titre">{{ map.name }}</span>
            <span class="details">
              <DifficultyBadge :difficulty="map.difficulty" />
              <span class="texte-doux petit">
                {{ map.obstacles.length }} obstacles
              </span>
            </span>
          </span>
        </label>
      </div>

      <fieldset class="joueurs">
        <legend>Joueurs max</legend>
        <span class="choix">
          <label
            v-for="n in [2, 3, 4]"
            :key="n"
            class="choix-nombre"
            :class="{ choisi: maxPlayers === n }"
          >
            <input
              v-model="maxPlayers"
              class="visuellement-cache"
              type="radio"
              name="maxPlayers"
              :value="n"
            />
            {{ n }}
          </label>
        </span>
      </fieldset>

      <button
        class="bouton bouton-principal"
        :disabled="busy || !selectedMapId"
        @click="onCreate"
      >
        Créer la partie
      </button>
    </section>

    <p class="separateur"><span>ou</span></p>

    <form class="rejoindre" @submit.prevent="onJoin">
      <label class="champ">
        Code d’invitation
        <input
          v-model="invitationCode"
          placeholder="K7Q2M9"
          maxlength="6"
          autocapitalize="characters"
          autocomplete="off"
        />
      </label>
      <button type="submit" class="bouton bouton-secondaire" :disabled="busy">
        Rejoindre
      </button>
    </form>

    <p v-if="error" class="erreur" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.haut {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.logo {
  font-family: var(--police-logo);
  font-size: 26px;
}

.pastille {
  padding: 7px 14px;
  border: 2px solid var(--texte);
  border-radius: 999px;
  background: var(--jaune);
  font-size: 14px;
  font-weight: 700;
}

.bloc {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.grand {
  font-size: 28px;
  margin-bottom: 4px;
}

.maps {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.carte-map {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px;
  border: 2px solid var(--texte);
  border-radius: 20px;
  background: var(--surface);
  cursor: pointer;
}

.carte-map.choisie {
  border: 3px solid var(--rouge);
  padding: 9px;
}

.carte-map:has(input:focus-visible),
.choix-nombre:has(input:focus-visible) {
  outline: 3px solid var(--texte);
  outline-offset: 2px;
}

.infos {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.details {
  display: flex;
  align-items: center;
  gap: 8px;
}

.petit {
  font-size: 13px;
}

.joueurs {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 0;
  padding: 0;
  border: none;
}

.joueurs legend {
  float: left;
  font-size: 14px;
  font-weight: 700;
}

.choix {
  display: flex;
  gap: 8px;
}

.choix-nombre {
  display: grid;
  place-items: center;
  width: 44px;
  height: 35px;
  border: 2px solid var(--texte);
  border-radius: 999px;
  background: var(--surface);
  font-weight: 700;
  cursor: pointer;
}

.choix-nombre.choisi {
  background: var(--texte);
  color: var(--surface);
}

.separateur {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  color: var(--texte-doux);
  font-size: 14px;
}

.separateur::before,
.separateur::after {
  content: '';
  flex: 1;
  height: 2px;
  background: var(--bordure);
}

.rejoindre {
  display: flex;
  align-items: flex-end;
  gap: 10px;
}

.rejoindre .champ {
  flex: 1;
}

.rejoindre .bouton {
  width: auto;
}

.visuellement-cache {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
