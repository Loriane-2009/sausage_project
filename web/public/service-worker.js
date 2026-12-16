// Service worker minimal, inspiré du cours (Spotlified) : il rend l'app
// installable, sans rien mettre en cache. Pas d'écouteur « fetch » vide :
// Chrome le signale comme inutile et il ralentit la navigation. Les requêtes
// (pages, /api, /ws) passent donc toujours directement par le réseau.
self.addEventListener('install', () => {});
self.addEventListener('activate', () => {});
