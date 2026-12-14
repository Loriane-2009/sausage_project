import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// En local, Vite tourne sur le port 5173 et l'API sur le port 3000.
// Le proxy envoie /api, /api-docs et /ws à l'API : le front et l'API
// ont alors la même adresse, comme en production (pas besoin de CORS).
const apiUrl = 'http://localhost:3000';

export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: {
      '/api': apiUrl,
      '/api-docs': apiUrl,
      '/ws': { target: apiUrl, ws: true }
    }
  }
});
