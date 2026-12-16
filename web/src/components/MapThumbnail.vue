<script setup>
// Miniature d'une map : la grille 20×20 avec ses obstacles, dessinée en SVG
// à partir des données de l'API (comme dans les maquettes).
const GRID_SIZE = 20;

defineProps({
  map: { type: Object, required: true },
  size: { type: Number, default: 72 }
});

// Couleur du terrain selon la difficulté
const GROUND = {
  easy: { fond: '#9fd46a', bande: '#8ec85a' },
  medium: { fond: '#5a9e48', bande: '#4f913e' },
  hard: { fond: '#efe1c0', bande: '#e6d5ae' }
};
</script>

<template>
  <svg
    class="miniature"
    :width="size"
    :height="size"
    :viewBox="`0 0 ${GRID_SIZE} ${GRID_SIZE}`"
    role="img"
    :aria-label="`Map ${map.name}`"
  >
    <rect
      :width="GRID_SIZE"
      :height="GRID_SIZE"
      :fill="GROUND[map.difficulty]?.fond"
    />
    <!-- Bandes de tonte, une ligne sur deux -->
    <rect
      v-for="row in GRID_SIZE / 2"
      :key="row"
      :y="(row - 1) * 2"
      :width="GRID_SIZE"
      height="1"
      :fill="GROUND[map.difficulty]?.bande"
    />
    <circle
      v-for="obstacle in map.obstacles"
      :key="`${obstacle.x}-${obstacle.y}`"
      :cx="obstacle.x + 0.5"
      :cy="obstacle.y + 0.5"
      r="0.6"
      fill="var(--texte)"
    />
  </svg>
</template>

<style scoped>
.miniature {
  flex-shrink: 0;
  border-radius: 14px;
  border: 2px solid var(--texte);
}
</style>
