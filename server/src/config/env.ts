import path from "node:path";
import dotenv from "dotenv";

// Support both server/.env and the repository-root .env (the documented workflow).
dotenv.config({ path: path.resolve(process.cwd(), ".env"), quiet: true });
dotenv.config({ path: path.resolve(process.cwd(), "..", ".env"), quiet: true });

function int(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const nodeEnv = process.env.NODE_ENV ?? "development";

export const env = {
  nodeEnv,
  isProd: nodeEnv === "production",
  isTest: nodeEnv === "test",
  port: int(process.env.PORT, 4000),
  version: process.env.npm_package_version ?? "1.0.0",
  logLevel: process.env.LOG_LEVEL ?? (nodeEnv === "test" ? "silent" : "info"),
  artifactsDir:
    process.env.ARTIFACTS_DIR ?? path.resolve(process.cwd(), "..", "data", "processed"),
  clientDist:
    process.env.CLIENT_DIST ?? path.resolve(process.cwd(), "..", "client", "dist"),
  clientOrigins: (process.env.CLIENT_ORIGIN ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  rateLimitWindowMs: int(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
  rateLimitMax: int(process.env.RATE_LIMIT_MAX, 300),
  recommendRateLimitMax: int(process.env.RECOMMEND_RATE_LIMIT_MAX, 90),
} as const;
