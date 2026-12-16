<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { getGame, leaveGame } from '../lib/api.js';
import { currentUser, forgetUser } from '../lib/auth.js';
import MapThumbnail from '../components/MapThumbnail.vue';
import { DIFFICULTY_LABELS } from '../difficulties.js';
import { joinRoom, leaveRoom, onWsError } from '../ws.js';

const route = useRoute();
const router = useRouter();
const user = currentUser.value;
const gameId = route.params.id;

const game = ref(null);
const players = ref([]);
const error = ref('');
const busy = ref(false);
let room = null;

// Couleur de la pastille de chaque joueur, dans l'ordre d'arrivée
const PLAYER_COLORS = [
  'var(--teckel)',
  'var(--bleu)',
  'var(--rose)',
  'var(--ciel)'
];

// Fonctions qui retirent les écouteurs de la room quand on quitte la page
const removeListeners = [];

const isHost = computed(() => game.value?.host === user?.id);
const emptySlots = computed(() =>
  Math.max((game.value?.maxPlayers ?? 0) - players.value.length, 0)
);

function handleError(err) {
  if (err.status === 401) {
    // Cookie expiré : on oublie l'utilisateur, sinon le router renvoie au lobby
    forgetUser();
    router.push({ name: 'login' });
    return;
  }
  error.value = err.message;
}

// Le serveur passe lui-même la partie en "playing" et lance la boucle de jeu.
// S'il refuse (pas l'hôte, moins de 2 joueurs…), l'erreur arrive par ws:error.
function onStart() {
  error.value = '';
  room.sendCmd('start_game');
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

    // Refus du serveur WebSocket (par ex. lancement impossible)
    removeListeners.push(
      onWsError(message => {
        error.value = message;
      })
    );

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
  <div class="salle">
    <div class="ecran">
      <header class="haut">
        <RouterLink
          :to="{ name: 'lobby' }"
          class="retour"
          aria-label="Retour au lobby"
          >←</RouterLink
        >
        <h1 class="titre">Salle d’attente</h1>
      </header>

      <template v-if="game">
        <section class="carte-code">
          <p class="texte-doux petit">Code de la partie</p>
          <p class="code">{{ game.invitationCode }}</p>
          <p class="texte-doux petit">Partage-le à tes ami·e·s</p>
        </section>

        <section v-if="game.map" class="map-choisie">
          <MapThumbnail :map="game.map" :size="56" />
          <div>
            <p class="titre">{{ game.map.name }}</p>
            <p class="petit">
              {{ DIFFICULTY_LABELS[game.map.difficulty] }} ·
              {{ game.map.obstacles.length }} obstacles
            </p>
          </div>
        </section>

        <section class="joueurs">
          <div class="titre-joueurs">
            <h2 class="titre">Joueurs</h2>
            <span class="compteur"
              >{{ players.length }} / {{ game.maxPlayers }}</span
            >
          </div>

          <ul class="liste">
            <li
              v-for="(player, index) in players"
              :key="player.userId"
              class="joueur"
            >
              <span
                class="couleur"
                :style="{ background: PLAYER_COLORS[index] }"
              ></span>
              <span class="nom">{{ player.username }}</span>
              <span v-if="player.userId === game.host" class="hote">Hôte</span>
            </li>
            <li v-for="n in emptySlots" :key="`vide-${n}`" class="place-vide">
              En attente d’un joueur…
            </li>
          </ul>
        </section>

        <div class="actions">
          <button
            v-if="isHost"
            class="bouton bouton-principal"
            :disabled="busy || players.length < 2"
            @click="onStart"
          >
            Lancer la partie
          </button>
          <p v-else class="texte-doux petit centre">
            L’hôte va lancer la partie…
          </p>
          <button class="quitter" :disabled="busy" @click="onLeave">
            Quitter la salle
          </button>
        </div>
      </template>

      <p v-if="error" class="erreur" role="alert">{{ error }}</p>
    </div>
  </div>
</template>

<style scoped>
.salle {
  min-height: 100vh;
  background: var(--jaune);
}

.haut {
  display: flex;
  align-items: center;
  gap: 8px;
}

.retour {
  color: var(--texte);
  font-size: 22px;
  font-weight: 700;
  text-decoration: none;
}

.petit {
  font-size: 13px;
  margin: 0;
}

.carte-code {
  padding: 24px 16px;
  border: 2px solid var(--texte);
  border-radius: 24px;
  background: var(--surface);
  text-align: center;
}

.code {
  margin: 6px 0;
  font-family: var(--police-logo);
  font-size: 44px;
  letter-spacing: 2px;
  color: var(--rouge);
}

.map-choisie {
  display: flex;
  align-items: center;
  gap: 12px;
}

.map-choisie p {
  margin: 0 0 4px;
}

.joueurs {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.titre-joueurs {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.compteur,
.hote {
  padding: 5px 12px;
  border-radius: 999px;
  background: var(--surface);
  font-size: 14px;
  font-weight: 700;
}

.hote {
  background: var(--jaune);
  font-size: 13px;
}

.liste {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.joueur,
.place-vide {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 0 14px 0 10px;
  border-radius: 999px;
  box-sizing: border-box;
}

.joueur {
  background: var(--surface);
}

.couleur {
  width: 24px;
  height: 24px;
  border: 2px solid var(--texte);
  border-radius: 50%;
}

.nom {
  flex: 1;
  font-family: var(--police-titre);
  font-weight: 900;
  font-size: 18px;
}

.place-vide {
  justify-content: center;
  min-height: 50px;
  border: 2px dashed var(--texte);
  color: var(--texte-doux);
  font-size: 14px;
  font-weight: 700;
}

.actions {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: auto;
}

.centre {
  text-align: center;
}

.quitter {
  border: none;
  background: none;
  color: var(--texte);
  font: 700 14px var(--police-texte);
  cursor: pointer;
}
</style>
