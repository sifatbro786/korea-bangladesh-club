import mongoose from "mongoose";
import { getEnv } from "./env.js";

/**
 * No `server-only` here: proxy.js (system settings) imports this. App code imports ./db.js.
 *
 * One MongoDB connection per server process (survives dev HMR via globalThis).
 * Call `await connectDb()` before any model query.
 *
 * autoIndex is off in production: indexes (incl. TTL) are created by `npm run db:setup`,
 * so a deploy never blocks on index builds.
 */
const cache = (globalThis.__kbbccMongo ??= { conn: null, promise: null });

export async function connectDb() {
    if (cache.conn) return cache.conn;

    if (!cache.promise) {
        const env = getEnv();
        mongoose.set("strictQuery", true);
        cache.promise = mongoose
            .connect(env.MONGODB_URI, {
                dbName: env.MONGODB_DB_NAME,
                bufferCommands: false,
                maxPoolSize: 10,
                serverSelectionTimeoutMS: 8000,
                autoIndex: env.NODE_ENV !== "production",
            })
            .catch((error) => {
                cache.promise = null; // allow a retry on the next request
                throw error;
            });
    }

    cache.conn = await cache.promise;
    return cache.conn;
}
