import { spawn, ChildProcess } from 'child_process';
import fs from 'fs';
import net from 'net';
import path from 'path';
import mongoose from 'mongoose';

const DEFAULT_WIN_MONGOD_PATHS = [
  'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
];

export function resolveMongodBinary(customBin?: string): string {
  if (customBin && fs.existsSync(customBin)) return customBin;
  if (process.env.MONGOD_BIN && fs.existsSync(process.env.MONGOD_BIN)) return process.env.MONGOD_BIN;
  for (const candidate of DEFAULT_WIN_MONGOD_PATHS) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return 'mongod';
}

export async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        server.close(() => reject(new Error('Failed to allocate free port')));
        return;
      }
      const port = addr.port;
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

export async function isPortOpen(port: number, host = '127.0.0.1'): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    socket.setTimeout(600);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
  });
}

async function waitForPort(port: number, timeoutMs = 20000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isPortOpen(port)) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for mongod on 127.0.0.1:${port}`);
}

export interface ReplicaSetHandle {
  uri: string;
  port: number;
  replSetName: string;
  dbPath: string;
  process?: ChildProcess;
  stop: () => Promise<void>;
}

export async function ensureReplicaSetInitiated(
  port: number,
  replSetName: string,
  dbName = 'deynbook'
): Promise<string> {
  const directUri = `mongodb://127.0.0.1:${port}/${dbName}?directConnection=true`;
  const conn = await mongoose.createConnection(directUri, {
    serverSelectionTimeoutMS: 10000,
  }).asPromise();

  try {
    const admin = conn.db!.admin();
    try {
      const status = await admin.command({ replSetGetStatus: 1 });
      if (status.ok === 1) {
        // Wait for primary
        const start = Date.now();
        while (Date.now() - start < 20000) {
          const hello = await admin.command({ hello: 1 });
          if (hello.isWritablePrimary) break;
          await new Promise((r) => setTimeout(r, 200));
        }
        return `mongodb://127.0.0.1:${port}/${dbName}?replicaSet=${replSetName}&directConnection=true`;
      }
    } catch {
      // Not initiated yet
    }

    await admin.command({
      replSetInitiate: {
        _id: replSetName,
        members: [{ _id: 0, host: `127.0.0.1:${port}` }],
      },
    });

    const start = Date.now();
    while (Date.now() - start < 25000) {
      const hello = await admin.command({ hello: 1 });
      if (hello.isWritablePrimary) break;
      await new Promise((r) => setTimeout(r, 250));
    }

    return `mongodb://127.0.0.1:${port}/${dbName}?replicaSet=${replSetName}&directConnection=true`;
  } finally {
    await conn.close();
  }
}

export async function startLocalReplicaSet(options: {
  port?: number;
  replSetName?: string;
  dbPath: string;
  dbName?: string;
  mongodBin?: string;
  reuseIfRunning?: boolean;
}): Promise<ReplicaSetHandle> {
  const port = options.port ?? 27018;
  const replSetName = options.replSetName ?? 'rs0';
  const dbName = options.dbName ?? 'deynbook';
  const dbPath = path.resolve(options.dbPath);

  if (options.reuseIfRunning && (await isPortOpen(port))) {
    const uri = await ensureReplicaSetInitiated(port, replSetName, dbName);
    return {
      uri,
      port,
      replSetName,
      dbPath,
      stop: async () => {
        // Reused external process — do not kill
      },
    };
  }

  fs.mkdirSync(dbPath, { recursive: true });
  const bin = resolveMongodBinary(options.mongodBin);

  const proc = spawn(
    bin,
    [
      '--replSet',
      replSetName,
      '--port',
      String(port),
      '--bind_ip',
      '127.0.0.1',
      '--dbpath',
      dbPath,
      '--quiet',
    ],
    {
      stdio: ['ignore', 'ignore', 'pipe'],
      windowsHide: true,
    }
  );

  let stderrBuf = '';
  proc.stderr?.on('data', (chunk) => {
    stderrBuf += chunk.toString();
  });

  const exitedEarly = new Promise<never>((_, reject) => {
    proc.once('exit', (code) => {
      if (code !== 0 && code !== null) {
        reject(new Error(`mongod exited prematurely with code ${code}: ${stderrBuf}`));
      }
    });
    proc.once('error', reject);
  });

  try {
    await Promise.race([waitForPort(port, 20000), exitedEarly]);
    const uri = await ensureReplicaSetInitiated(port, replSetName, dbName);

    const stop = async () => {
      if (proc.killed || proc.exitCode !== null) return;
      await new Promise<void>((resolve) => {
        proc.once('exit', () => resolve());
        proc.kill('SIGTERM');
        setTimeout(() => {
          if (proc.exitCode === null) proc.kill('SIGKILL');
          resolve();
        }, 4000);
      });
    };

    return { uri, port, replSetName, dbPath, process: proc, stop };
  } catch (err) {
    if (proc.exitCode === null) proc.kill('SIGKILL');
    throw err;
  }
}
