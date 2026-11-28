import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globalSetup: ["./tests/global-setup.ts"],
    // Integration tests share one database, so run files one at a time.
    fileParallelism: false,
    env: {
      NODE_ENV: "test",
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/fieldsync_test",
      JWT_SECRET: "test-secret-that-is-long-enough",
      UPLOAD_DIR: path.join(tmpdir(), "fieldsync-test-uploads"),
      EXPO_PUSH_ENABLED: "false",
    },
  },
});
