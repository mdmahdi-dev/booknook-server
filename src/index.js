require("dotenv").config({ quiet: true });

const { createApp } = require("./app");
const { connectToDatabase, closeDatabase } = require("./db");

const PORT = Number.parseInt(process.env.PORT || "5000", 10);
const SHUTDOWN_TIMEOUT_MS = 10000;

let server = null;
let shuttingDown = false;

async function shutdown(reason, exitCode = 0) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  console.log(`[shutdown] ${reason}. Closing resources...`);

  const forceExitTimer = setTimeout(() => {
    console.error("[shutdown] Graceful shutdown timed out. Forcing exit.");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
      console.log("[shutdown] HTTP server closed.");
    }

    await closeDatabase();
    console.log("[shutdown] MongoDB connection closed.");

    process.exit(exitCode);
  } catch (error) {
    console.error("[shutdown] Failed to close resources cleanly:", error);
    process.exit(1);
  }
}

async function start() {
  if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error(`Invalid PORT value: ${process.env.PORT}`);
  }

  const db = await connectToDatabase();
  console.log(`[startup] Connected to MongoDB database "${db.databaseName}".`);

  const app = createApp();

  server = app.listen(PORT, () => {
    console.log(`[startup] BookNook API listening on http://localhost:${PORT}`);
  });

  server.on("error", (error) => {
    console.error("[startup] HTTP server error:", error);
    shutdown("HTTP server error", 1);
  });
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    shutdown(`${signal} received`);
  });
}

process.on("unhandledRejection", (reason) => {
  console.error("[process] Unhandled promise rejection:", reason);
  shutdown("Unhandled promise rejection", 1);
});

process.on("uncaughtException", (error) => {
  console.error("[process] Uncaught exception:", error);
  shutdown("Uncaught exception", 1);
});

start().catch(async (error) => {
  console.error("[startup] Failed to start BookNook API:", error);
  await closeDatabase().catch(() => {});
  process.exit(1);
});
