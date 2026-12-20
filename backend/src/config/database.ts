import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDatabase(uri: string = env.MONGODB_URI): Promise<typeof mongoose> {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    retryWrites: true,
  });

  if (env.REQUIRE_REPLICA_SET) {
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error('MongoDB connection established without database handle.');
    }
    const hello = await db.admin().command({ hello: 1 });
    if (!hello.setName) {
      await mongoose.disconnect();
      throw new Error(
        'DeynBook requires a transaction-capable MongoDB replica set (or MongoDB Atlas). ' +
          'The connected MongoDB server is standalone (no replica set name). ' +
          'Start the local dev replica set with "npm.cmd run mongo:rs" and point MONGODB_URI to ' +
          '"mongodb://127.0.0.1:27018/deynbook?replicaSet=rs0&directConnection=true".'
      );
    }
  }

  return mongoose;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
