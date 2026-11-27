import fs from "node:fs";
import path from "node:path";
import express, { type Express } from "express";
import compression from "compression";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { AppError, NotFoundError } from "./lib/errors.js";
import { apiRateLimiter } from "./middleware/rateLimit.js";
import { apiNotFound, errorHandler } from "./middleware/error.js";
import { apiRouter } from "./routes/index.js";
import { loadArtifacts } from "./repositories/artifact.repository.js";

export function createApp(): Express {
  // Fail fast if the exported artifacts are missing or malformed.
  loadArtifacts();

  const app = express();
  app.disable("x-powered-by");
  if (env.isProd) app.set("trust proxy", 1);

  app.use(
    pinoHttp({
      logger,
      autoLogging: !env.isTest,
      redact: ["req.headers.authorization", "req.headers.cookie"],
      customLogLevel: (_req, res, error) => {
        if (error || res.statusCode >= 500) return "error";
        if (res.statusCode >= 400) return "warn";
        return "info";
      },
    }),
  );

  app.use(
    helmet({
      contentSecurityPolicy: env.isProd
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: [
                "'self'",
                "data:",
                "https://server.arcgisonline.com",
                "https://*.basemaps.cartocdn.com",
              ],
              connectSrc: ["'self'"],
              fontSrc: ["'self'", "data:"],
              objectSrc: ["'none'"],
              frameAncestors: ["'none'"],
              baseUri: ["'self'"],
              formAction: ["'self'"],
            },
          }
        : false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      let sameOrigin = false;
      if (origin) {
        try {
          sameOrigin = new URL(origin).host === req.headers.host;
        } catch {
          sameOrigin = false;
        }
      }
      if (!origin || sameOrigin || env.clientOrigins.includes(origin)) {
        callback(null, {
          origin: true,
          methods: ["GET", "POST", "OPTIONS"],
          allowedHeaders: ["Content-Type"],
          maxAge: 86_400,
        });
        return;
      }
      callback(new AppError(403, "CORS_ORIGIN", "Origin is not allowed"));
    }),
  );

  app.use(compression());
  app.use(express.json({ limit: "64kb", strict: true }));
  app.use(express.urlencoded({ extended: false, limit: "16kb" }));

  app.use("/api", apiRateLimiter);
  app.use("/api", apiRouter);
  app.use("/api", apiNotFound);

  const indexHtml = path.join(env.clientDist, "index.html");
  if (fs.existsSync(indexHtml)) {
    app.use(
      express.static(env.clientDist, {
        index: false,
        maxAge: "1h",
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      }),
    );
    app.use((req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api")) {
        next();
        return;
      }
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(indexHtml);
    });
  }

  app.use((req, _res, next) => {
    next(new NotFoundError(`Route ${req.method} ${req.originalUrl} was not found`));
  });

  app.use(errorHandler);
  return app;
}
