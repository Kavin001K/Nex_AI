import type { Express, Request, Response } from "express";
import { createServer, type Server } from "node:http";

export async function registerRoutes(app: Express): Promise<Server> {
  // Health check endpoint - used by load balancers and monitoring
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      status: "healthy",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  });

  // API status endpoint
  app.get("/api/status", (_req: Request, res: Response) => {
    res.json({
      version: "1.0.1",
      environment: process.env.NODE_ENV || "development",
      message: "NEX API is running",
    });
  });

  // Catch-all for undefined API routes
  app.all("/api/*", (req: Request, res: Response) => {
    res.status(404).json({
      error: "Not Found",
      message: `API endpoint ${req.method} ${req.path} does not exist`,
    });
  });

  const httpServer = createServer(app);

  return httpServer;
}
