<!-- Écran Classement (maquette « 05 · Classement ») -->
<script setup>
import { computed, ref, watch } from 'vue';
import { RouterLink, useRouter } from 'vue-router';

import { api } from '../lib/api.js';
import { currentUser, forgetUser } from '../lib/auth.js';

const router = useRouter();

const FILTERS = [
  { value: '', label: 'Toutes' },
  { value: 'easy', label: 'Facile' },
  { value: 'medium', label: 'Moyen' },
  { value: 'hard', label: 'Difficile' }
];
const PAGE_SIZE = 10;

const difficulty = ref('');
const page = ref(1);
const rows = ref([]);
const total = ref(0);
const loading = ref(true);
const error = ref('');

const pageCount = computed(() =>
  Math.max(1, Math.ceil(total.value / PAGE_SIZE))
);

// Couleur du badge : or, argent, bronze pour le podium
function medal(rank) {
  return ['or', 'argent', 'bronze'][rank - 1] ?? '';
}

async function load() {
  loading.value = true;
  error.value = '';
  const params = new URLSearchParams({ page: page.value, pageSize: PAGE_SIZE });
  if (difficulty.value) {
    params.set('difficulty', difficulty.value);
  }
  try {
    const result = await api(`/api/rankings?${params}`);
    rows.value = result.data;
    total.value = result.total;
  } catch (err) {
    if (err.status === 401) {
      forgetUser();
      router.push('/connexion');
      return;
    }
    error.value = 'Impossible de charger le classement pour le moment.';
  } finally {
    loading.value = false;
  }
}

// Changer de filtre ramène à la page 1
function choose(value) {
  difficulty.value = value;
  page.value = 1;
}

watch([difficulty, page], load, { immediate: true });
</script>

<template>
  <div class="page">
    <div class="ecran">
      <header class="barre">
        <RouterLink to="/lobby" class="retour" aria-label="Retour au lobby">
          ←
        </RouterLink>
        <h1 class="titre">Classement</h1>
      </header>

      <div class="filtres" role="group" aria-label="Difficulté">
        <button
          v-for="filter in FILTERS"
          :key="filter.value"
          type="button"
          class="filtre"
          :class="{ actif: difficulty === filter.value }"
          :aria-pressed="difficulty === filter.value"
          @click="choose(filter.value)"
        >
          {{ filter.label }}
        </button>
      </div>

      <p v-if="error" class="erreur" role="alert">{{ error }}</p>
      <p v-else-if="loading" class="texte-doux">Chargement…</p>
      <p v-else-if="rows.length === 0" class="vide">
        Aucune partie terminée pour l’instant. À toi de jouer !
      </p>

      <ol v-else class="liste">
        <li
          v-for="row in rows"
          :key="row.userId"
          class="ligne"
          :class="{ moi: row.userId === currentUser?.id }"
        >
          <span class="rang" :class="medal(row.rank)">{{ row.rank }}</span>
          <span class="pseudo">{{ row.username }}</span>
          <span class="score" :aria-label="`${row.bestScore} points`">
            {{ row.bestScore }}
          </span>
        </li>
      </ol>

      <nav v-if="pageCount > 1" class="pagination" aria-label="Pages">
        <button type="button" :disabled="page === 1" @click="page--">
          ← Précédent
        </button>
        <span>Page {{ page }} / {{ pageCount }}</span>
        <button
          type="button"
          class="suivant"
          :disabled="page === pageCount"
          @click="page++"
        >
          Suivant →
        </button>
      </nav>
    </div>
  </div>
</template>

<style scoped>
.page {
  background: var(--rose);
}

.ecran {
  gap: 20px;
}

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

.filtres {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.filtre {
  padding: 8px 14px;
  border: 1.5px solid var(--texte);
  border-radius: 999px;
  background: var(--surface);
  color: var(--texte-doux);
  font: 500 14px var(--police-texte);
  cursor: pointer;
}

.filtre.actif {
  background: var(--rouge);
  color: var(--surface);
  font-weight: 700;
}

.vide {
  margin: 0;
  font-weight: 700;
}

.liste {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ligne {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 6px 6px 8px;
  border-radius: 999px;
  background: var(--surface);
  border: 2px solid transparent;
}

.ligne.moi {
  border-color: var(--rouge);
}

.rang {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--bordure);
  font-weight: 700;
  font-size: 14px;
}

.rang.or {
  background: var(--jaune);
}

.rang.argent {
  background: #cfd6e0;
}

.rang.bronze {
  background: #e8a066;
}

.pseudo {
  flex: 1;
  font-family: var(--police-titre);
  font-weight: 900;
  font-size: 18px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.score {
  padding: 8px 14px;
  border-radius: 999px;
  background: var(--jaune);
  font-family: var(--police-titre);
  font-weight: 900;
  font-size: 18px;
}

.pagination {
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 500;
}

.pagination button {
  background: none;
  border: none;
  padding: 8px 0;
  color: var(--texte);
  font: 700 15px var(--police-texte);
  cursor: pointer;
}

.pagination .suivant {
  color: var(--rouge);
}

.pagination button:disabled {
  color: var(--texte-doux);
  cursor: not-allowed;
}
</style>
