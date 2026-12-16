<script setup>
import { DIFFICULTY_LABELS } from '../difficulties.js';

defineProps({
  difficulty: { type: String, required: true }
});
</script>

<template>
  <span class="badge" :class="`badge-${difficulty}`">
    {{ DIFFICULTY_LABELS[difficulty] }}
  </span>
</template>

<style scoped>
.badge {
  display: inline-block;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 700;
}

.badge-easy {
  background: #8fcf5a;
}

.badge-medium {
  background: var(--jaune);
}

.badge-hard {
  background: var(--orange);
}
</style>
