<!-- Écran Profil (maquette « 03 · Profil ») -->
<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';

import TeckelLogo from '../components/TeckelLogo.vue';
import { api } from '../lib/api.js';
import { currentUser, forgetUser, logout, rememberUser } from '../lib/auth.js';

const router = useRouter();

const user = ref(currentUser.value);
const stats = reactive({ games: '–', bestScore: '–', bestRank: '–' });

const form = reactive({
  username: user.value?.username ?? '',
  email: user.value?.email ?? ''
});
const errors = reactive({ username: '', email: '' });
const message = ref('');
const saving = ref(false);

// Le formulaire a-t-il changé par rapport au profil actuel ?
const changed = computed(
  () =>
    form.username.trim() !== user.value?.username ||
    form.email.trim() !== user.value?.email
);

// Cookie expiré ou compte supprimé : retour à la connexion
function handleError(err) {
  if (err.status === 401) {
    forgetUser();
    router.push('/connexion');
    return true;
  }
  return false;
}

// Statistiques calculées à partir des parties terminées du joueur
// (les 50 plus récentes, le maximum que l'API renvoie en une fois)
async function loadStats(userId) {
  const { total, data } = await api(
    `/api/games?userId=${userId}&status=finished&pageSize=50`
  );
  const mine = data
    .map(game => game.participations.find(p => p.user === userId))
    .filter(p => p && p.score !== null && p.score !== undefined);

  stats.games = total;
  stats.bestScore = mine.length ? Math.max(...mine.map(p => p.score)) : '–';
  const bestRank = mine.length ? Math.min(...mine.map(p => p.rank)) : null;
  stats.bestRank = bestRank ? (bestRank === 1 ? '1er' : `${bestRank}e`) : '–';
}

onMounted(async () => {
  try {
    // Profil à jour depuis l'API (pseudo ou e-mail changés ailleurs)
    const fresh = await api(`/api/users/${user.value.id}`);
    user.value = fresh;
    rememberUser(fresh);
    form.username = fresh.username;
    form.email = fresh.email;
    await loadStats(fresh.id);
  } catch (err) {
    handleError(err);
  }
});

function validate() {
  const username = form.username.trim();
  errors.username =
    username.length < 3 || username.length > 20
      ? 'Le pseudo doit faire entre 3 et 20 caractères.'
      : '';
  errors.email = /^\S+@\S+\.\S+$/.test(form.email.trim())
    ? ''
    : 'Cet e-mail n’a pas l’air valide.';
  return !errors.username && !errors.email;
}

async function save() {
  message.value = '';
  if (!validate()) {
    return;
  }

  // On n'envoie que ce qui a changé
  const body = {};
  if (form.username.trim() !== user.value.username) {
    body.username = form.username.trim();
  }
  if (form.email.trim() !== user.value.email) {
    body.email = form.email.trim();
  }

  saving.value = true;
  try {
    const updated = await api(`/api/users/${user.value.id}`, {
      method: 'PATCH',
      body
    });
    user.value = updated;
    rememberUser(updated);
    message.value = 'Modifications enregistrées.';
  } catch (err) {
    if (handleError(err)) {
      return;
    }
    if (err.status === 409 && err.message.startsWith('username')) {
      errors.username = 'Ce pseudo est déjà pris.';
    } else if (err.status === 409 && err.message.startsWith('email')) {
      errors.email = 'Cet e-mail a déjà un compte.';
    } else {
      message.value = 'Impossible d’enregistrer pour le moment, réessaie.';
    }
  } finally {
    saving.value = false;
  }
}

async function signOut() {
  await logout();
  router.push('/connexion');
}

async function deleteAccount() {
  const ok = window.confirm(
    'Supprimer ton compte ? Les parties que tu as créées seront supprimées (même terminées) et tu seras retiré·e des autres. C’est définitif.'
  );
  if (!ok) {
    return;
  }
  try {
    await api(`/api/users/${user.value.id}`, { method: 'DELETE' });
    await logout();
    router.push('/connexion');
  } catch (err) {
    if (!handleError(err)) {
      message.value = 'Impossible de supprimer le compte pour le moment.';
    }
  }
}
</script>

<template>
  <div class="ecran">
    <header class="barre">
      <RouterLink to="/lobby" class="retour" aria-label="Retour au lobby">
        ←
      </RouterLink>
      <h1 class="titre">Profil</h1>
    </header>

    <section class="entete">
      <div class="avatar">
        <TeckelLogo :width="66" />
      </div>
      <p class="pseudo">{{ user?.username }}</p>
      <p class="texte-doux">{{ user?.email }}</p>
    </section>

    <section class="stats" aria-label="Statistiques">
      <div class="stat">
        <strong>{{ stats.games }}</strong>
        <span>Parties</span>
      </div>
      <div class="stat">
        <strong>{{ stats.bestScore }}</strong>
        <span>Meilleur score</span>
      </div>
      <div class="stat">
        <strong>{{ stats.bestRank }}</strong>
        <span>Meilleur rang</span>
      </div>
    </section>

    <form class="formulaire" novalidate @submit.prevent="save">
      <label class="champ">
        Pseudo
        <input
          v-model="form.username"
          type="text"
          autocomplete="username"
          :aria-invalid="errors.username ? 'true' : 'false'"
        />
        <span v-if="errors.username" class="erreur">{{ errors.username }}</span>
      </label>

      <label class="champ">
        E-mail
        <input
          v-model="form.email"
          type="email"
          autocomplete="email"
          :aria-invalid="errors.email ? 'true' : 'false'"
        />
        <span v-if="errors.email" class="erreur">{{ errors.email }}</span>
      </label>

      <p v-if="message" class="message" role="status">{{ message }}</p>

      <button class="bouton bouton-secondaire" :disabled="saving || !changed">
        {{ saving ? 'Enregistrement…' : 'Enregistrer les modifications' }}
      </button>
    </form>

    <div class="bas">
      <button class="bouton bouton-principal" type="button" @click="signOut">
        Se déconnecter
      </button>
      <button class="supprimer" type="button" @click="deleteAccount">
        Supprimer mon compte
      </button>
    </div>
  </div>
</template>

<style scoped>
.barre {
  display: flex;
  align-items: center;
  gap: 12px;
}

.retour {
  color: var(--texte);
  font-size: 22px;
  text-decoration: none;
}

.entete {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.avatar {
  display: grid;
  place-items: center;
  width: 96px;
  height: 96px;
  border-radius: 50%;
  background: var(--jaune);
  border: 2px solid var(--texte);
}

.pseudo {
  font-family: var(--police-titre);
  font-weight: 900;
  font-size: 22px;
  margin: 4px 0 0;
}

.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 14px 8px;
  border: 2px solid var(--texte);
  border-radius: 20px;
  background: var(--surface);
}

.stat strong {
  font-family: var(--police-titre);
  font-weight: 900;
  font-size: 20px;
}

.stat span {
  font-size: 12px;
  font-weight: 500;
  color: var(--texte-doux);
  text-align: center;
}

.formulaire {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.bas {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.message {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
}

.supprimer {
  background: none;
  border: none;
  color: var(--rouge);
  font: 700 14px var(--police-texte);
  cursor: pointer;
  padding: 8px;
}
</style>
