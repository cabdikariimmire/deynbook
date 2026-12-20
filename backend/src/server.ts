import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { whatsappGateway } from './services/whatsappService.js';

async function bootstrap() {
  await connectDatabase(env.MONGODB_URI);
  await whatsappGateway.autoRestoreIfLinked();
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    console.log(`[DeynBook API] Listening on http://127.0.0.1:${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async () => {
    console.log('\n[DeynBook API] Shutting down gracefully...');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[DeynBook API] Startup failed:', err);
  process.exit(1);
});
