<!-- Écran Inscription (maquette « 02 · Inscription ») -->
<script setup>
import { reactive, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';

import { register } from '../lib/auth.js';

const router = useRouter();

const form = reactive({ username: '', email: '', password: '' });
const errors = reactive({ username: '', email: '', password: '' });
const generalError = ref('');
const loading = ref(false);

// Mêmes règles que l'API : on prévient avant d'envoyer
function validate() {
  const username = form.username.trim();
  errors.username =
    username.length < 3 || username.length > 20
      ? 'Le pseudo doit faire entre 3 et 20 caractères.'
      : '';
  errors.email = /^\S+@\S+\.\S+$/.test(form.email.trim())
    ? ''
    : 'Cet e-mail n’a pas l’air valide.';
  errors.password =
    form.password.length < 8
      ? 'Le mot de passe doit faire 8 caractères minimum.'
      : '';
  return !errors.username && !errors.email && !errors.password;
}

async function submit() {
  generalError.value = '';
  if (!validate()) {
    return;
  }

  loading.value = true;
  try {
    await register(form.username.trim(), form.email.trim(), form.password);
    router.push('/lobby');
  } catch (err) {
    // 409 : pseudo ou e-mail déjà pris (l'API dit lequel)
    if (err.status === 409 && err.message.startsWith('username')) {
      errors.username = 'Ce pseudo est déjà pris.';
    } else if (err.status === 409 && err.message.startsWith('email')) {
      errors.email = 'Cet e-mail a déjà un compte.';
    } else {
      generalError.value =
        'Impossible de créer le compte pour le moment, réessaie.';
    }
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="page">
    <main class="ecran">
      <header class="barre">
        <RouterLink to="/connexion" class="retour" aria-label="Retour">
          ←
        </RouterLink>
        <h1 class="titre">Créer un compte</h1>
      </header>

      <p class="intro">
        Choisis ton pseudo : c’est lui qui s’affichera au-dessus de ton teckel.
      </p>

      <form class="formulaire" novalidate @submit.prevent="submit">
        <label class="champ">
          Pseudo
          <input
            v-model="form.username"
            type="text"
            autocomplete="username"
            :aria-invalid="errors.username ? 'true' : 'false'"
          />
          <span v-if="errors.username" class="erreur">{{
            errors.username
          }}</span>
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

        <label class="champ">
          Mot de passe
          <input
            v-model="form.password"
            type="password"
            autocomplete="new-password"
            :aria-invalid="errors.password ? 'true' : 'false'"
          />
          <span v-if="errors.password" class="erreur">{{
            errors.password
          }}</span>
        </label>

        <p v-if="generalError" class="erreur" role="alert">
          {{ generalError }}
        </p>

        <button class="bouton bouton-principal" :disabled="loading">
          {{ loading ? 'Création…' : 'Créer mon compte' }}
        </button>
      </form>

      <p class="lien bas">
        Déjà un compte ?
        <RouterLink to="/connexion">Se connecter</RouterLink>
      </p>
    </main>
  </div>
</template>

<style scoped>
.page {
  background: var(--orange);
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

.intro {
  margin: 0;
  font-size: 15px;
}

.formulaire {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.bas {
  margin-top: auto;
}
</style>
