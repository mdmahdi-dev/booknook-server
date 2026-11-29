const express = require("express");
const cors = require("cors");
const { isDatabaseConnected } = require("./db");
const booksRouter = require("./routes/books");
const borrowsRouter = require("./routes/borrows");

function createApp() {
  const app = express();
  const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:3000";

  app.disable("x-powered-by");

  app.use(
    cors({
      origin: clientOrigin,
      credentials: true,
    })
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true }));

  app.get("/", (req, res) => {
    res.status(200).json({
      status: "ok",
      service: "booknook-server",
      database: isDatabaseConnected() ? "connected" : "disconnected",
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.use("/api/books", booksRouter);
  app.use("/api/borrows", borrowsRouter);

  app.use((req, res) => {
    res.status(404).json({
      error: {
        status: 404,
        message: `Route not found: ${req.method} ${req.originalUrl}`,
      },
    });
  });

  // Centralized error handler. Keep the four arguments so Express recognizes it.
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) => {
    if (res.headersSent) {
      return next(error);
    }

    const status = Number(error.status || error.statusCode) || 500;
    const isServerError = status >= 500;

    if (isServerError) {
      console.error("[error]", error);
    }
    if (status === 401) {
      res.set("WWW-Authenticate", "Bearer");
    }

    let message = error.message || "Request failed.";
    if (error.type === "entity.parse.failed") {
      message = "Invalid JSON payload.";
    } else if (isServerError) {
      message = "Internal server error.";
    }

    res.status(status).json({
      error: {
        status,
        message,
      },
    });
  });

  return app;
}

module.exports = { createApp };
