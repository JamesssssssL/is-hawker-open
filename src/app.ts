import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import hawkerRoutes from "./routes/hawker.routes.js";
import { HttpError } from "./utils/httpError.js";

const app = express();

// Serve the static frontend from public/ (works from both src/ and dist/).
const publicDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../public",
);
app.use(express.static(publicDir));

// Parse JSON request bodies (useful once you add POST/PUT endpoints).
app.use(express.json());

// Simple health check.
app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

app.use("/api/hawkers", hawkerRoutes);

// 404 handler.
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "Route not found" });
});

// Central error handler.
app.use(
  (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }

    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  },
);

export default app;
