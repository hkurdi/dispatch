import { config as loadDotenv } from "dotenv";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:net";
import cors from "@fastify/cors";
import Fastify from "fastify";
import { registerRoutes } from "./routes.js";

const currentDir = dirname(fileURLToPath(import.meta.url));
const rootEnvPath = resolve(currentDir, "../../.env");
if (existsSync(rootEnvPath)) {
  loadDotenv({ path: rootEnvPath });
} else {
  loadDotenv();
}

const port = 3001;
const host = "0.0.0.0";

type EnvVars = { cohereApiKey: string; tavilyApiKey: string };

function validateEnv(): EnvVars {
  const cohereApiKey = process.env.COHERE_API_KEY;
  const tavilyApiKey = process.env.TAVILY_API_KEY;
  const missing: string[] = [];
  if (!cohereApiKey) missing.push("COHERE_API_KEY");
  if (!tavilyApiKey) missing.push("TAVILY_API_KEY");
  if (missing.length > 0) {
    for (const key of missing) {
      console.error(`Missing ${key}. Make sure your .env file is filled in.`);
    }
    process.exit(1);
  }
  return {
    cohereApiKey: cohereApiKey as string,
    tavilyApiKey: tavilyApiKey as string,
  };
}

async function isPortFree(targetPort: number): Promise<boolean> {
  return new Promise((resolveCheck) => {
    const tester = createServer()
      .once("error", (err: NodeJS.ErrnoException) => {
        if (err.code === "EADDRINUSE") resolveCheck(false);
        else resolveCheck(false);
      })
      .once("listening", () => {
        tester.close(() => resolveCheck(true));
      })
      .listen(targetPort, "127.0.0.1");
  });
}

async function start(): Promise<void> {
  const env = validateEnv();

  const free = await isPortFree(port);
  if (!free) {
    console.error(
      `Port ${port} is already in use. Please free the port and try again.`,
    );
    process.exit(1);
  }

  const app = Fastify({ logger: false });
  await app.register(cors, {
    origin: ["http://localhost:5173", "http://127.0.0.1:5173"],
    methods: ["GET", "POST", "OPTIONS"],
  });

  registerRoutes(app, env.cohereApiKey, env.tavilyApiKey);

  try {
    await app.listen({ port, host });
    console.log(`Dispatch server listening on http://localhost:${port}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Failed to start server: ${message}`);
    process.exit(1);
  }
}

void start();
