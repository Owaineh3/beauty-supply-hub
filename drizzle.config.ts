import type { Config } from "drizzle-kit";
import path from "path";

const raw = process.env.DATABASE_URL || "file:./data/dev.db";
const filePath = raw.startsWith("file:") ? raw.slice(5) : raw;
const absPath = path.isAbsolute(filePath) ? filePath : path.join(process.cwd(), filePath);

export default {
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url: `file:${absPath}`,
  },
} satisfies Config;
