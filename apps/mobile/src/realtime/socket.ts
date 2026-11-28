import { io, type Socket } from "socket.io-client";
import { API_URL } from "@/lib/config";
import { requestSync } from "@/sync/runtime";

let socket: Socket | null = null;

/**
 * Live updates while the app is open. The server only says "job X changed";
 * we answer with a normal sync so there is one path for data to arrive.
 */
export function connectRealtime(token: string): () => void {
  socket?.disconnect();
  socket = io(API_URL, { auth: { token }, transports: ["websocket"], reconnectionDelayMax: 30_000 });

  socket.on("connect", requestSync);
  socket.on("job:changed", requestSync);

  return () => {
    socket?.disconnect();
    socket = null;
  };
}
