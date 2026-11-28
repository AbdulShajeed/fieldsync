import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // A fallback keeps `prisma generate` working in CI where no database is needed.
    url: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/fieldsync",
  },
});
