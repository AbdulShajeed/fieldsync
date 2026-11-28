import { createServer } from "node:http";
import { createApp } from "./app.js";
import { config } from "./config.js";
import { prisma } from "./db.js";
import { enablePushNotifications } from "./push.js";
import { attachRealtime } from "./realtime.js";

const app = createApp();
const server = createServer(app);
const io = attachRealtime(server);
enablePushNotifications();

server.listen(config.PORT, () => {
  console.log(`FieldSync API listening on http://localhost:${config.PORT}`);
});

async function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`);
  await io.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
