import "./load-env";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
// pg emits "error" on the pool for problems with idle clients (e.g. the
// provider recycling a connection). Without a listener, Node treats an
// unhandled EventEmitter "error" as fatal and kills the whole process —
// so a single dropped idle connection would take the entire server down.
pool.on("error", (err) => {
  console.error("Postgres pool idle client error (non-fatal):", err);
});
export const db = drizzle(pool, { schema });

export * from "./schema";
