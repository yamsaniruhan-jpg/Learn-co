import "dotenv/config";
import fs from "fs";
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

import authRoutes from "./server/routes/authRoutes";
import userRoutes from "./server/routes/userRoutes";
import practiceRoutes from "./server/routes/practiceRoutes";
import leaderboardRoutes from "./server/routes/leaderboardRoutes";
import aiRoutes from "./server/routes/aiRoutes";
import creatorRoutes from "./server/routes/creatorRoutes";
import learningRoutes from "./server/routes/learningRoutes";
import copilotRoutes from "./server/routes/copilotRoutes";
import { mentorshipRouter } from "./server/routes/mentorshipRoutes";
import plannerRoutes from "./server/routes/plannerRoutes";
import { analyticsRouter } from "./server/routes/analyticsRoutes";
import studyRoomRoutes from "./server/routes/studyRoomRoutes";
import { studyRoomHub } from "./server/services/studyRoomHub";
import amiRoutes from "./server/routes/amiRoutes";
import achieversRoutes from "./server/routes/achieversRoutes";
import studyStudioRoutes from "./server/routes/studyStudioRoutes";
import i18nRoutes from "./server/routes/i18nRoutes";
import { amiLiveHub } from "./server/services/amiLiveHub";
import gamificationStudioRoutes from "./server/routes/gamificationStudioRoutes";
import adminAiRoutes from "./server/routes/adminAiRoutes";
// Legacy CommonJS routers. Their folders are marked `"type": "commonjs"`, so
// these default imports resolve in dev (ESM + tsx) and in the bundled CJS build.
import subscriptionRoutes from "./routes/subscription";
import gamificationRoutes from "./routes/gamification";
import gamificationService from "./services/gamificationService";
import marketplaceRoutes from "./routes/marketplace";
import { setSessionResolver } from "./middleware/auth";
import { Database, flushDb } from "./server/db";
import { closeSqlPool, isSqlConfigured } from "./src/db/index";
import { reportEnvironmentValidation } from "./server/services/envValidation";
import { adminAuth } from "./server/services/firebaseAdmin";
import cors from "cors";
import cookieParser from "cookie-parser";
import securityHeaders, { cspNonceMiddleware, injectNonceIntoHtml } from "./server/middleware/securityHeaders";
import { createCsrfProtection, ensureCsrfCookie } from "./server/middleware/csrf";
import { requireAuth } from "./server/middleware/authMiddleware";
import aiRateLimiter from "./server/middleware/aiRateLimit";
import { getAllowedOrigins } from "./server/middleware/originPolicy";

/** Serve built public files without turning unknown URLs into soft 404s, injecting per-request CSP nonces into HTML. */
export function mountProductionStatic(app: express.Express, distPath: string) {
  const indexHtmlPath = path.join(distPath, 'index.html');
  const notFoundHtmlPath = path.join(distPath, '404.html');

  const sendNoncedHtml = (req: express.Request, res: express.Response, filePath: string, status: number) => {
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      ensureCsrfCookie(req, res);
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(status).send(injectNonceIntoHtml(raw, String(res.locals.cspNonce || '')));
    } catch {
      res.status(status === 200 ? 404 : status).type('text').send('Not found');
    }
  };

  app.get(['/', '/index.html'], (req, res) => sendNoncedHtml(req, res, indexHtmlPath, 200));
  app.get('/404.html', (req, res) => sendNoncedHtml(req, res, notFoundHtmlPath, 404));

  // Defense in depth: only the client build is public. Server bundles, source
  // maps, runtime data and dotfiles must never be served from the static root.
  // `req.path` is NOT URL-decoded by Express, while express.static decodes
  // before touching disk, so decode here too (e.g. /server%2ecjs).
  app.use((req, res, next) => {
    let decodedPath: string;
    try {
      decodedPath = decodeURIComponent(req.path || '');
    } catch {
      res.status(400).type('text').send('Bad request');
      return;
    }
    const segments = decodedPath.replace(/\\/g, '/').split('/').filter(Boolean);
    const blocked = segments.some((segment) => (
      segment.startsWith('.')
      || /(^|\.)server(?:\.cjs|\.cjs\.map|\.js|\.js\.map)?$/i.test(segment)
      || /\.map$/i.test(segment)
      || /^\.learnco_db\.json(?:\.tmp)?$/i.test(segment)
    ));
    if (blocked) {
      res.status(404).type('text').send('Not found');
      return;
    }
    next();
  });
  app.use(express.static(distPath, {
    index: false,
    dotfiles: 'deny',
    setHeaders: (res, filePath) => {
      const base = path.basename(filePath);
      if (base === 'sw.js' || base === 'manifest.json') {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      }
      if (base === 'sw.js') {
        res.setHeader('Service-Worker-Allowed', '/');
      }
    },
  }));
  app.use((req, res) => {
    if ((req.method === 'GET' || req.method === 'HEAD') && req.accepts('html')) {
      return sendNoncedHtml(req, res, notFoundHtmlPath, 404);
    }
    res.status(404).type('text').send('Not found');
  });
}

/**
 * Builds the fully-wired Express application without binding a port.
 * Exported so integration tests can exercise the real route stack.
 */
export async function createApp() {
  const app = express();
  app.set("trust proxy", 1);

  // ORDER MATTERS — nonce generation before security headers
  app.use(cspNonceMiddleware);
  app.use(securityHeaders);

  // Same-origin requests need no CORS permission. Cross-origin browser clients
  // must be listed explicitly; do not trust entire shared hosting domains.
  const allowedOrigins = getAllowedOrigins();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        return callback(null, allowedOrigins.has(origin));
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
      allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token", "X-LearnCo-Language"],
    })
  );

  // Stripe verifies the signature against the original bytes, before JSON parsing.
  app.use("/api/subscription/webhook", express.raw({ type: "application/json", limit: "1mb" }));

  // Creator document uploads and Copilot photo doubts accept base64 payloads up to 10mb;
  // Creator generation & resource edits accept up to 3mb so route-level limits (2MB sourceText, 1MB content) return structured error codes;
  // avatar uploads accept 2MB images (~2.7MB base64); all other routes are capped at 100kb.
  const largeUploadJsonParser = express.json({ limit: "10mb" });
  const creatorContentJsonParser = express.json({ limit: "3mb" });
  const avatarUploadJsonParser = express.json({ limit: "4mb" });
  const defaultJsonParser = express.json({ limit: "100kb" });
  app.post("/api/creator/sources", largeUploadJsonParser);
  app.post("/api/creator/generate", creatorContentJsonParser);
  app.put("/api/creator/resources/:id", creatorContentJsonParser);
  app.post("/api/copilot/chat", largeUploadJsonParser);
  app.post("/api/copilot/stream", largeUploadJsonParser);
  app.post("/api/ami/chat", largeUploadJsonParser);
  app.post("/api/ami/vision-file", largeUploadJsonParser);
  app.post("/api/ami/transcribe", largeUploadJsonParser);
  app.post("/api/achievers/form-check", largeUploadJsonParser);
  app.post("/api/achievers/scan-textbook", largeUploadJsonParser);
  app.post("/api/study-studio/lecture/transcribe", largeUploadJsonParser);
  app.post("/api/user/avatar", avatarUploadJsonParser);
  app.use((req, res, next) => {
    // Normalize so trailing-slash / case variants (e.g. /api/creator/generate/)
    // get the same parser as the canonical path instead of falling through
    // to the 100kb default parser and failing with a misleading 413.
    const normalizedPath = (req.path || "").toLowerCase().replace(/\/+$/, "") || "/";
    if (
      (req.method === "POST" &&
        (normalizedPath === "/api/creator/sources" ||
          normalizedPath === "/api/creator/generate" ||
          normalizedPath === "/api/copilot/chat" ||
          normalizedPath === "/api/copilot/stream" ||
          normalizedPath === "/api/ami/chat" ||
          normalizedPath === "/api/ami/vision-file" ||
          normalizedPath === "/api/ami/transcribe" ||
          normalizedPath === "/api/achievers/form-check" ||
          normalizedPath === "/api/achievers/scan-textbook" ||
          normalizedPath === "/api/study-studio/lecture/transcribe" ||
          normalizedPath === "/api/user/avatar")) ||
      (req.method === "PUT" && /^\/api\/creator\/resources\/[^/]+$/.test(normalizedPath))
    ) {
      return next();
    }
    return defaultJsonParser(req, res, next);
  });
  app.use(express.urlencoded({ extended: true, limit: "100kb" }));

  // Cookie parser & CSRF protection for state-changing API requests
  app.use(cookieParser());
  app.use("/api", createCsrfProtection(allowedOrigins));

  const redactResetToken = (url: string) => url
    .replace(/(\/api\/auth\/reset-password\/)[^/?]+/i, '$1[REDACTED]')
    .replace(/([?&](?:reset_token|token|ticket)=)[^&]*/gi, '$1[REDACTED]');
  app.use((req, res, next) => {
    if (req.url.startsWith("/api")) {
      console.log(`[API Request] ${req.method} ${redactResetToken(req.url)}`);
    }
    next();
  });

  // AI Studio internal control plane status check
  app.get(["/__aistudio_internal_control_plane/dev/status", "/__aistudio_internal_control_plane/dev/status/", "/dev/status"], (req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.status(200).json({
      status: "ready",
      state: "READY",
      ready: true,
      healthy: true,
      app: "Learn.co",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  });

  const sqlConfigured = isSqlConfigured();
  let sqlHydrated = false;
  let sqlStatus: 'not_configured' | 'hydrating' | 'hydrated' | 'unavailable' = sqlConfigured ? 'hydrating' : 'not_configured';
  let sqlHydrationRetryTimer: ReturnType<typeof setTimeout> | null = null;
  let sqlRetryCancelled = false;

  app.locals.cancelSqlRetry = () => {
    sqlRetryCancelled = true;
    if (sqlHydrationRetryTimer) {
      clearTimeout(sqlHydrationRetryTimer);
      sqlHydrationRetryTimer = null;
    }
  };

  app.get(["/healthz", "/_ah/health"], (_req, res) => {
    res.status(200).send("OK");
  });

  app.get("/health", (_req, res) => {
    res.status(200).json({
      status: "ok",
      app: "Learn.co",
      sqlConfigured,
      sqlHydrated,
      sqlStatus,
      redisConfigured: Boolean(process.env.REDIS_URL?.trim()),
      firebaseAdminConfigured: Boolean(adminAuth),
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  });

  // Health check endpoint
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      app: "Learn.co",
      volume: 6,
      auth: "active",
      creatorStudio: "active",
      learningStudio: "active",
      omniCopilot: "active",
      sqlConfigured,
      sqlHydrated,
      sqlStatus,
      redisConfigured: Boolean(process.env.REDIS_URL?.trim()),
      firebaseAdminConfigured: Boolean(adminAuth),
      ...(sqlStatus === 'unavailable' ? { sqlWarmupStatus: "background_retry" } : {}),
      timestamp: new Date().toISOString(),
    });
  });

  // Let the legacy CommonJS routers authenticate tokens issued by
  // /api/auth/signin|signup against the application session store.
  setSessionResolver((token: string) => Database.getSessionUser(token));
  // CJS legacy services cannot require the TypeScript DB directly under the
  // ESM runtime; inject the same authoritative instance explicitly. Also set
  // the process-global key because mixed loaders can duplicate CJS modules.
  gamificationService.setAppDatabase(Database);
  (globalThis as any)[Symbol.for('learnco.appDatabase')] = Database;

  // Start SQL hydration without blocking HTTP port binding so Cloud Run / load balancer
  // probes on / and /health succeed immediately on cold start.
  const MAX_SQL_RETRY_ATTEMPTS = 5;
  const runSqlHydration = async (attempt = 1): Promise<void> => {
    if (!sqlConfigured || sqlRetryCancelled) return;
    sqlStatus = 'hydrating';
    try {
      const ok = await Database.hydrateFromSql();
      if (ok) {
        sqlHydrated = true;
        sqlStatus = 'hydrated';
        return;
      }
      sqlStatus = 'unavailable';
    } catch (err) {
      sqlStatus = 'unavailable';
      const safeCode = (err as any)?.code || 'hydration_error';
      console.warn(`[CloudSQL] Background startup hydration attempt ${attempt} failed:`, safeCode);
    }
    if (!sqlRetryCancelled && attempt < MAX_SQL_RETRY_ATTEMPTS && process.env.NODE_ENV !== 'test') {
      const delayMs = Math.min(30_000, 1000 * 2 ** (attempt - 1));
      sqlHydrationRetryTimer = setTimeout(() => {
        sqlHydrationRetryTimer = null;
        void runSqlHydration(attempt + 1);
      }, delayMs);
      sqlHydrationRetryTimer.unref?.();
    }
  };
  const hydrationTask = runSqlHydration();
  if (process.env.NODE_ENV === "test") {
    await hydrationTask;
  } else {
    void hydrationTask;
  }

  // Mount API Endpoints
  app.use("/api/auth", authRoutes);
  app.use("/api/user", userRoutes);
  app.use("/api/practice", practiceRoutes);
  app.use("/api/learning", learningRoutes);
  app.use("/api/leaderboard", leaderboardRoutes);
  app.use("/api/ai", requireAuth, aiRateLimiter, aiRoutes);
  app.use("/api/creator", creatorRoutes);
  app.use("/api/copilot", requireAuth, copilotRoutes);
  app.use("/api/mentorship", mentorshipRouter);
  app.use("/api/subscription", subscriptionRoutes);
  app.use("/api/gamification", gamificationStudioRoutes);
  app.use("/api/gamification", gamificationRoutes);
  app.use("/api/marketplace", marketplaceRoutes);
  app.use("/api/planner", plannerRoutes);
  app.use("/api/analytics", analyticsRouter);
  app.use("/api/study-rooms", studyRoomRoutes);
  app.use("/api/ami", amiRoutes);
  app.use("/api/achievers", achieversRoutes);
  app.use("/api/study-studio", studyStudioRoutes);
  app.use("/api/i18n", i18nRoutes);
  app.use("/api/admin/ai", adminAiRoutes);

  // Unknown API paths must return JSON, never the SPA shell.
  app.use("/api", (_req, res) => {
    res.status(404).json({ success: false, error: "API endpoint not found." });
  });

  // Vite middleware for development vs static build for production
  // Centralised error handler. Must be registered after all routes so body-parser
  // failures (malformed JSON), validation errors and thrown exceptions return
  // predictable JSON instead of Express's default HTML stack trace, which leaked
  // file paths and line numbers to clients.
  app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = Number(err?.status || err?.statusCode) || 500;
    const isClientError = status >= 400 && status < 500;

    if (!isClientError) {
      console.error(`[API Error] ${req.method} ${redactResetToken(req.originalUrl)}:`, redactResetToken(String(err?.message || err)));
    }

    // Avoid leaking internals for 5xx responses.
    const message = isClientError
      ? err?.message || "Invalid request."
      : "An unexpected server error occurred.";

    if (res.headersSent) return;
    const resolvedCode =
      err?.code && isClientError
        ? err.code
        : status === 413 || err?.type === 'entity.too.large'
        ? 'PAYLOAD_TOO_LARGE'
        : undefined;
    res.status(status).json({
      success: false,
      error: message,
      ...(resolvedCode ? { code: resolvedCode } : {}),
    });
  });

  const isCompiledCjs = typeof __filename === "string" && __filename.endsWith("server.cjs");
  if (process.env.NODE_ENV === "test") {
    // API-only mode for integration tests: skip the SPA/static layer.
  } else if (process.env.NODE_ENV !== "production" && !isCompiledCjs) {
    app.get("/sw.js", (_req, res) => {
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Service-Worker-Allowed", "/");
      res.sendFile(path.join(process.cwd(), "public", "sw.js"));
    });
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: "spa",
    });
    app.use(async (req, res, next) => {
      const cleanPath = (req.url || '').split('?')[0];
      const isHtmlEntry =
        (req.method === 'GET' || req.method === 'HEAD') &&
        (cleanPath === '/' || cleanPath === '/index.html');
      if (!isHtmlEntry) {
        return next();
      }
      try {
        const templatePath = path.resolve(process.cwd(), 'index.html');
        const template = fs.readFileSync(templatePath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        ensureCsrfCookie(req, res);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.status(200).send(injectNonceIntoHtml(transformed, String(res.locals.cspNonce || '')));
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    mountProductionStatic(app, path.join(process.cwd(), "dist"));
  }

  return app;
}

function resolveCliPort(): number | null {
  const eqArg = process.argv.find((arg) => arg.startsWith("--port="));
  if (eqArg) {
    const parsed = parseInt(eqArg.slice("--port=".length), 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const portArgIndex = process.argv.indexOf("--port");
  if (portArgIndex !== -1 && process.argv[portArgIndex + 1]) {
    const parsed = parseInt(process.argv[portArgIndex + 1], 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function isNginxProxyToDefaultPort(defaultPort: number): boolean {
  if (!process.env.APP_DIR) return false;
  try {
    const nginxConf = fs.readFileSync("/etc/nginx/nginx.conf", "utf8");
    return (
      nginxConf.includes(`http://localhost:${defaultPort}`) ||
      nginxConf.includes(`http://127.0.0.1:${defaultPort}`)
    );
  } catch {
    return false;
  }
}

export async function startServer() {
  reportEnvironmentValidation();
  const app = await createApp();

  const cliPort = resolveCliPort();
  const defaultPort = parseInt(process.env.DEFAULT_APP_PORT || "3000", 10) || 3000;
  const envPortRaw = process.env.PORT ? parseInt(process.env.PORT, 10) : NaN;
  const envPort = Number.isFinite(envPortRaw) && envPortRaw > 0 ? envPortRaw : null;

  // In AI Studio / Cloud Run containers, nginx often binds PORT=8080 and proxies
  // to localhost:3000. When launched without `--port 3000` (e.g. `npm start`),
  // target port 3000 directly when nginx owns 8080, and also fall back on EADDRINUSE.
  const initialPort = cliPort
    ? cliPort
    : envPort && envPort !== defaultPort && isNginxProxyToDefaultPort(defaultPort)
      ? defaultPort
      : envPort || defaultPort;

  const listenOnPort = (targetPort: number) =>
    new Promise<ReturnType<typeof app.listen>>((resolve, reject) => {
      const candidate = app.listen(targetPort, "0.0.0.0");
      const onError = (err: any) => {
        candidate.removeListener("listening", onListening);
        candidate.close(() => {});
        reject(err);
      };
      const onListening = () => {
        candidate.removeListener("error", onError);
        resolve(candidate);
      };
      candidate.once("error", onError);
      candidate.once("listening", onListening);
    });

  let boundPort = initialPort;
  let server: ReturnType<typeof app.listen>;
  try {
    server = await listenOnPort(initialPort);
  } catch (err: any) {
    if (!cliPort && err?.code === "EADDRINUSE" && initialPort !== defaultPort) {
      console.warn(
        `[Server] Port ${initialPort} already in use; falling back to port ${defaultPort}.`
      );
      boundPort = defaultPort;
      server = await listenOnPort(defaultPort);
    } else {
      console.error(`[Server] Error on port ${initialPort}:`, err?.code || err?.message || err);
      process.exit(1);
    }
  }

  console.log(`Learn.co Server running on http://0.0.0.0:${boundPort}`);
  studyRoomHub.attachWebSocketServer(server);
  amiLiveHub.attachWebSocketServer(server);
  server.on("upgrade", (request, socket) => {
    const urlPath = (request.url || "").split("?")[0];
    if (urlPath !== "/ws/study-rooms" && urlPath !== "/ws/ami-live") {
      socket.destroy();
    }
  });

  server.on("error", (err: any) => {
    console.error(`[Server] Error on port ${boundPort}:`, err?.code || err?.message || err);
    process.exit(1);
  });

  let shuttingDown = false;
  const shutdown = (exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    app.locals.cancelSqlRetry?.();
    studyRoomHub.close();
    amiLiveHub.close();

    const forceExitTimer = setTimeout(() => {
      console.error('[Server] Forced exit after shutdown timeout.');
      process.exit(1);
    }, 10_000);
    forceExitTimer.unref?.();

    server.close(async () => {
      try {
        await flushDb();
        await closeSqlPool().catch(() => {});
        clearTimeout(forceExitTimer);
        process.exit(exitCode);
      } catch (error) {
        console.error('[Server] Failed to flush data during shutdown:', (error as Error)?.message || error);
        clearTimeout(forceExitTimer);
        process.exit(1);
      }
    });
  };

  process.on("unhandledRejection", (reason) => {
    const safeType = reason instanceof Error ? reason.name : typeof reason;
    console.error(`[Server] Unhandled promise rejection (${safeType}).`);
  });
  process.on("uncaughtException", (err) => {
    console.error(`[Server] Uncaught exception (${err?.name || 'Error'}). Initiating shutdown.`);
    shutdown(1);
  });

  process.on("SIGTERM", () => shutdown(0));
  process.on("SIGINT", () => shutdown(0));
  return server;
}

// Only boot when executed directly (not when imported by tests).
const isDirectRun =
  process.argv[1] && /server\.(ts|js|cjs|mts)$/.test(process.argv[1]) && !process.env.VITEST;

if (isDirectRun) {
  startServer().catch((error) => {
    console.error('[Server] Startup failed:', error);
    process.exitCode = 1;
  });
}

