import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { verifyToken } from "./auth/tokens.js";
import { config } from "./config.js";
import { type JobChangedEvent, jobEvents } from "./events.js";

const userRoom = (id: string) => `user:${id}`;
const ADMIN_ROOM = "role:admin";

/**
 * Socket.IO server. Clients connect with their JWT and get a small
 * `job:changed` event when a job they can see changes. The event only carries
 * ids and the new version; the app then runs a normal sync pull, so there is
 * one code path for getting data onto the device.
 */
export function attachRealtime(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    cors: { origin: config.CORS_ORIGIN === "*" ? true : config.CORS_ORIGIN.split(",") },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    const user = typeof token === "string" ? verifyToken(token) : null;
    if (!user) return next(new Error("unauthorized"));
    socket.data.user = user;
    next();
  });

  io.on("connection", (socket) => {
    const user = socket.data.user as { id: string; role: string };
    void socket.join(userRoom(user.id));
    if (user.role === "ADMIN") void socket.join(ADMIN_ROOM);
  });

  const onChanged = (e: JobChangedEvent) => {
    const payload = { jobId: e.jobId, version: e.version };
    let target = io.to(ADMIN_ROOM);
    if (e.assigneeId) target = target.to(userRoom(e.assigneeId));
    // Tell the previous technician too, so the job disappears from their list.
    if (e.previousAssigneeId) target = target.to(userRoom(e.previousAssigneeId));
    target.emit("job:changed", payload);
  };
  jobEvents.on("changed", onChanged);
  io.on("close", () => jobEvents.off("changed", onChanged));

  return io;
}
