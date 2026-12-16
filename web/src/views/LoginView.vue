<!-- Écran Connexion (maquette « 01 · Connexion ») -->
<script setup>
import { ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';

import TeckelLogo from '../components/TeckelLogo.vue';
import { login } from '../lib/auth.js';

const router = useRouter();

const username = ref('');
const password = ref('');
const error = ref('');
const loading = ref(false);

async function submit() {
  error.value = '';

  if (!username.value.trim() || !password.value) {
    error.value = 'Entre ton pseudo et ton mot de passe.';
    return;
  }

  loading.value = true;
  try {
    await login(username.value.trim(), password.value);
    router.push('/lobby');
  } catch (err) {
    error.value =
      err.status === 401
        ? 'Pseudo ou mot de passe incorrect.'
        : 'Impossible de se connecter pour le moment, réessaie.';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="page">
    <main class="ecran">
      <div class="logo">
        <TeckelLogo :width="220" />
        <h1>Sausage</h1>
        <p class="texte-doux">Le Snake multijoueur… version teckel.</p>
      </div>

      <form class="formulaire" novalidate @submit.prevent="submit">
        <label class="champ">
          Pseudo
          <input
            v-model="username"
            type="text"
            autocomplete="username"
            :aria-invalid="error ? 'true' : 'false'"
          />
        </label>

        <label class="champ">
          Mot de passe
          <input
            v-model="password"
            type="password"
            autocomplete="current-password"
            :aria-invalid="error ? 'true' : 'false'"
          />
        </label>

        <p v-if="error" class="erreur" role="alert">{{ error }}</p>

        <button class="bouton bouton-principal" :disabled="loading">
          {{ loading ? 'Connexion…' : 'Se connecter' }}
        </button>
      </form>

      <p class="lien">
        Pas encore de compte ?
        <RouterLink to="/inscription">Créer un compte</RouterLink>
      </p>
    </main>
  </div>
</template>

<style scoped>
.page {
  background: var(--jaune);
}

.ecran {
  justify-content: center;
}

.logo {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;
}

h1 {
  font-family: var(--police-logo);
  font-weight: 400;
  font-size: 56px;
  margin: 0;
}

.logo .texte-doux {
  color: var(--texte);
}

.formulaire {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
</style>
