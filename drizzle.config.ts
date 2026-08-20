import type { Config } from "drizzle-kit";
import path from "path";

const raw = process.env.DATABASE_URL || "file:./data/dev.db";
const filePath = raw.startsWith("file:") ? raw.slice(5) : raw;

export default {
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url: path.isAbsolute(filePath) ? filePath : path.join(process.cwd(), filePath),
  },
} satisfies Config;
