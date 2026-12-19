import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import cors from "cors";
import helmet from "helmet";
import cookies from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import api from "./routes.js";
import { local } from "./media.js";
import { errors, ok, check } from "./middleware.js";
const app = express();
export const server = createServer(app);
const policy = { origin: process.env.CLIENT_URL, credentials: true };
app.locals.io = new Server(server, { cors: policy });
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);
app.use(
  helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }),
  cors(policy),
  cookies(),
  express.json({ limit: "32kb" }),
);
app.get("/api/health", (req, res) => {
  check(mongoose.connection.readyState === 1, "Database unavailable", 503);
  ok(res, { status: "healthy" });
});
if (local) app.use("/media", express.static(".data"));
app.use(
  "/api",
  rateLimit({
    windowMs: 60000,
    limit: 300,
    message: { success: false, message: "Too many requests" },
  }),
  api,
);
app.use((req, res) =>
  res.status(404).json({ success: false, message: "Not found" }),
);
app.use(errors);
export default app;
