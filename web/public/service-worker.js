// Service worker minimal, comme dans le cours (Spotlified) :
// il rend l'app installable, sans rien mettre en cache.
// Les requêtes (pages, /api, /ws) passent donc toujours par le réseau.
self.addEventListener('install', () => {});
self.addEventListener('activate', () => {});
self.addEventListener('fetch', () => {});
