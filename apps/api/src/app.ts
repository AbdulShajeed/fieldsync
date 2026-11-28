import cors from "cors";
import express from "express";
import helmet from "helmet";
import { authRouter } from "./auth/routes.js";
import { config } from "./config.js";
import { jobsRouter } from "./jobs/routes.js";
import { syncRouter } from "./sync/routes.js";
import { errorHandler, notFoundHandler } from "./lib/errors.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: config.CORS_ORIGIN === "*" ? true : config.CORS_ORIGIN.split(",") }));
  // Photos are sent as base64 inside sync batches, so allow larger bodies.
  app.use(express.json({ limit: "15mb" }));

  app.get("/health", (_req, res) => {
    res.json({ ok: true, time: new Date().toISOString() });
  });

  app.use(authRouter);
  app.use(jobsRouter);
  app.use(syncRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
