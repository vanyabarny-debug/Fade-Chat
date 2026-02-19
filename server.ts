import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  const PORT = 3000;
  const userSockets = new Map<string, string>(); // userId -> socketId

  // Socket.IO Logic for Signaling
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("register-user", (userId) => {
      userSockets.set(userId, socket.id);
      console.log(`Registered user ${userId} to socket ${socket.id}`);
    });

    socket.on("join-room", (roomId, userId) => {
      socket.join(roomId);
      socket.to(roomId).emit("user-connected", userId);

      socket.on("disconnect", () => {
        socket.to(roomId).emit("user-disconnected", userId);
        // Clean up userSockets if needed, but socket.id changes on reconnect anyway
        // We can iterate and delete, but Map iteration is O(n).
        // For MVP, we can leave it or do a reverse lookup map.
        for (const [uid, sid] of userSockets.entries()) {
          if (sid === socket.id) {
            userSockets.delete(uid);
            break;
          }
        }
      });
    });

    // Direct Signaling via User ID
    socket.on("signal-user", ({ targetUserId, type, payload }) => {
      const targetSocketId = userSockets.get(targetUserId);
      if (targetSocketId) {
        io.to(targetSocketId).emit("signal-user", { senderId: payload.sender, type, payload });
      } else {
        console.log(`User ${targetUserId} not found/offline`);
        // Optionally notify sender
      }
    });

    // WebRTC Signaling (Room-based fallback)
    socket.on("offer", (payload) => {
      payload.sender = socket.id;
      io.to(payload.target).emit("offer", payload);
    });

    socket.on("answer", (payload) => {
      payload.sender = socket.id;
      io.to(payload.target).emit("answer", payload);
    });

    socket.on("ice-candidate", (payload) => {
      payload.sender = socket.id;
      io.to(payload.target).emit("ice-candidate", payload);
    });
  });

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve static files from dist/
    // Since we are in dev mode mostly, this block is just a placeholder for production logic
    // But for this environment, we rely on Vite middleware mostly.
    // However, if we build, we need to serve static files.
    // For now, let's assume dev mode is primary.
    // If needed, we can add express.static logic here.
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
