<!-- Le teckel des maquettes, dessiné en SVG (sans image à charger) -->
<script setup>
defineProps({
  width: { type: Number, default: 220 }
});
</script>

<template>
  <svg
    :width="width"
    :height="(width * 44) / 120"
    viewBox="0 0 120 44"
    role="img"
    aria-label="Un teckel"
  >
    <rect
      x="0"
      y="14"
      width="16"
      height="6"
      rx="3"
      fill="var(--teckel)"
      transform="rotate(20 0 14)"
    />
    <rect x="10" y="12" width="84" height="22" rx="11" fill="var(--teckel)" />
    <rect
      x="22"
      y="30"
      width="8"
      height="12"
      rx="4"
      fill="var(--teckel-fonce)"
    />
    <rect
      x="74"
      y="30"
      width="8"
      height="12"
      rx="4"
      fill="var(--teckel-fonce)"
    />
    <rect x="82" y="4" width="30" height="22" rx="11" fill="var(--teckel)" />
    <rect x="100" y="14" width="14" height="10" rx="5" fill="var(--teckel)" />
    <rect
      x="84"
      y="8"
      width="10"
      height="16"
      rx="5"
      fill="var(--teckel-fonce)"
    />
    <rect x="80" y="12" width="5" height="22" rx="2" fill="var(--rouge)" />
    <circle cx="102" cy="12" r="2" fill="var(--texte)" />
    <circle cx="113.5" cy="16.5" r="2.5" fill="var(--texte)" />
  </svg>
</template>
