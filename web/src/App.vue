<script setup>
import { RouterLink, RouterView } from 'vue-router';
</script>

<template>
  <!-- Navigation provisoire, pour vérifier que les pages s'affichent -->
  <nav>
    <RouterLink to="/connexion">Connexion</RouterLink>
    <RouterLink to="/lobby">Lobby</RouterLink>
    <RouterLink to="/jeu">Jeu</RouterLink>
    <RouterLink to="/resultats">Résultats</RouterLink>
    <RouterLink to="/classement">Classement</RouterLink>
  </nav>

  <main>
    <RouterView />
  </main>
</template>

<style>
body {
  margin: 0;
  font-family: system-ui, sans-serif;
}

nav {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  padding: 1rem;
}

nav a.router-link-active {
  font-weight: bold;
}

main {
  padding: 1rem;
}
</style>
