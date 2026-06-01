import { config as loadDotenv } from "dotenv";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = dirname(fileURLToPath(import.meta.url));
const rootEnvPath = resolve(currentDir, "../../.env");
if (existsSync(rootEnvPath)) {
  loadDotenv({ path: rootEnvPath });
} else {
  loadDotenv();
}

export type StepEvent =
  | { type: "decompose"; subQuestions: string[] }
  | { type: "search"; subQuestion: string; resultsCount: number }
  | { type: "rerank"; subQuestion: string; topResult: string }
  | { type: "synthesize"; chunk: string }
  | { type: "error"; message: string }
  | { type: "done" };

export type SearchResult = {
  title: string;
  url: string;
  content: string;
};

export type RerankedGroup = {
  subQuestion: string;
  results: SearchResult[];
};

export type AgentConfig = {
  cohereApiKey: string;
  tavilyApiKey: string;
};

export type EnvVars = {
  cohereApiKey: string;
  tavilyApiKey: string;
};

export function validateEnv(): EnvVars {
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

export async function withTimeout<T>(
  task: Promise<T>,
  ms: number,
  label: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${ms}ms`)),
      ms,
    );
  });
  try {
    return await Promise.race([task, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
