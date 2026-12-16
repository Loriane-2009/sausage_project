import { createApp } from 'vue';

import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/dm-sans/800.css';
import '@fontsource/fraunces/900.css';
import '@fontsource/ultra';
import './assets/theme.css';
import App from './App.vue';
import router from './router/index.js';

createApp(App).use(router).mount('#app');

// Service worker : rend l'app installable (« Ajouter à l'écran d'accueil »)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('service-worker.js');
}
