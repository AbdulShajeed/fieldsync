import { createServer } from "node:http";
import { createApp } from "./app.js";
import { config } from "./config.js";

const app = createApp();
const server = createServer(app);

server.listen(config.PORT, () => {
  console.log(`FieldSync API listening on http://localhost:${config.PORT}`);
});
