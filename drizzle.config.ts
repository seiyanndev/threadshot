import { defineConfig } from "drizzle-kit";

// Used only for `npm run db:generate` (creates SQL migrations from the schema).
// The app applies those migrations itself on first database access.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
});
