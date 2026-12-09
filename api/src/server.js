import { createServer } from 'node:http';

import app from './app.js';
import { port } from './config.js';
import { startWsServer } from './ws.js';

const server = createServer(app);
startWsServer(server);

server.listen(port, () => {
  console.log(`Listening on http://localhost:${port}`);
});
