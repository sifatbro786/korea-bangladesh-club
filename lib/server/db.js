import "server-only";

// Server-only entry point; the implementation lives in db-core.js (also used by proxy.js).
export { connectDb } from "./db-core.js";
