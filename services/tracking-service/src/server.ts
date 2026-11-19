import { buildApp } from "./app";

import { connectDatabase, disconnectDatabase } from "./config/database";

import { env } from "./config/env";

const startServer = async () => {
  try {
    await connectDatabase();

    const app = await buildApp();

    await app.listen({
      port: env.PORT,
      host: env.HOST,
    });

    console.log(`Tracking Service running on port ${env.PORT}`);
  } catch (error) {
    console.error("Tracking Service startup failed:", error);
    process.exit(1);
  }
};

const shutdown = async () => {
  console.log("Shutting down Tracking Service...");

  try {
    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error("Shutdown failed:", error);
    process.exit(1);
  }
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

void startServer();
