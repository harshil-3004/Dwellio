import http from 'http';
import env from './config/env.js';
import connectDB from './config/db.js';
import { initSocket, emitSocket } from './socket/index.js';
import { createApp } from './app.js';
import { startScheduler } from './services/scheduler.service.js';

const app = createApp();
const server = http.createServer(app);

async function start() {
  await connectDB();
  initSocket(server);
  startScheduler(emitSocket);

  server.listen(env.PORT, '0.0.0.0', () => {
    console.log(`\n  🏠 Dwellio Backend running on http://localhost:${env.PORT}`);
    console.log(`  📡 Socket.IO ready`);
    console.log(`  🌍 CORS origins: ${env.CLIENT_URLS.join(', ')}`);
    console.log(`  📦 Environment: ${env.NODE_ENV}\n`);
  });
}

start().catch((err) => {
  console.error('[Dwellio] Failed to start:', err);
  process.exit(1);
});
