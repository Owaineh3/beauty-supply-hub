import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";
import path from "path";
import fs from "fs";

// DATABASE_URL for the SQLite default looks like "file:./data/dev.db".
// We resolve it relative to the project root and ensure the directory exists.
function resolveSqliteUrl(databaseUrl: string | undefined): string {
  const raw = databaseUrl || "file:./data/dev.db";
  const filePath = raw.startsWith("file:") ? raw.slice(5) : raw;
  const abs = path.isAbsolute(filePath) ? filePath : path.join(process.cwd(), filePath);
  const dir = path.dirname(abs);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return `file:${abs}`;
}

declare global {
  // eslint-disable-next-line no-var
  var __bsh_sqlite__: Client | undefined;
}

const dbUrl = resolveSqliteUrl(process.env.DATABASE_URL);

const sqlite = global.__bsh_sqlite__ ?? createClient({ url: dbUrl });

sqlite.execute("PRAGMA journal_mode = WAL");
sqlite.execute("PRAGMA foreign_keys = ON");

if (process.env.NODE_ENV !== "production") {
  global.__bsh_sqlite__ = sqlite;
}

export const db = drizzle(sqlite, { schema });
export const rawSqlite = sqlite;
