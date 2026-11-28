import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests cover plain TypeScript modules (sync engine, backoff, optimistic
// updates). They do not load React Native, so they run in Node.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
