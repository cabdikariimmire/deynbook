import path from 'path';
import { fileURLToPath } from 'url';
import { startLocalReplicaSet } from '../utils/replicaSetLauncher.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '../../..');
const dbPath = path.join(repoRoot, '.data', 'mongo-rs');

async function main() {
  const handle = await startLocalReplicaSet({
    port: 27018,
    replSetName: 'rs0',
    dbPath,
    dbName: 'deynbook',
    reuseIfRunning: true,
  });

  console.log(`[DeynBook MongoDB RS] Ready at ${handle.uri}`);
  console.log(`[DeynBook MongoDB RS] Data directory: ${handle.dbPath}`);

  if (!handle.process) {
    console.log('[DeynBook MongoDB RS] Reused existing replica set instance on port 27018.');
    return;
  }

  const shutdown = async () => {
    console.log('\n[DeynBook MongoDB RS] Shutting down...');
    await handle.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[DeynBook MongoDB RS] Failed to start:', err);
  process.exit(1);
});
