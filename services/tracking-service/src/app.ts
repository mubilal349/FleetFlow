import Fastify from "fastify";

import cors from "@fastify/cors";
import helmet from "@fastify/helmet";

import { env } from "./config/env";
import trackingRoutes from "./routes/tracking.routes";

const app = Fastify({
  logger: true,
});

const registerPlugins = async () => {
  await app.register(helmet);

  await app.register(cors, {
    origin: env.CORS_ORIGIN,
    credentials: true,
  });
};

const registerRoutes = async () => {
  app.get("/health", async () => {
    return {
      success: true,
      service: "tracking-service",
      status: "healthy",
      port: env.PORT,
      timestamp: new Date().toISOString(),
    };
  });

  await app.register(trackingRoutes, {
    prefix: "/tracking",
  });
};

export const buildApp = async () => {
  await registerPlugins();
  await registerRoutes();

  return app;
};
