import chalk from "chalk";
import ora, { type Ora } from "ora";
import { runAgent } from "./agent.js";
import { validateEnv } from "./types.js";

async function main(): Promise<void> {
  const env = validateEnv();
  const query = process.argv[2];
  if (!query || query.trim().length === 0) {
    console.error(chalk.red("Usage: bun run cli \"your research topic\""));
    process.exit(1);
  }

  console.log(chalk.bold.green("dispatch") + chalk.dim(" :: ") + query);
  console.log();

  let spinner: Ora | null = ora({
    text: "Decomposing query",
    color: "green",
  }).start();
  let synthesisStarted = false;

  const stopSpinner = (): void => {
    if (spinner) {
      spinner.stop();
      spinner = null;
    }
  };

  const swapSpinner = (text: string): void => {
    stopSpinner();
    spinner = ora({ text, color: "green" }).start();
  };

  try {
    for await (const event of runAgent(query, {
      cohereApiKey: env.cohereApiKey,
      tavilyApiKey: env.tavilyApiKey,
    })) {
      switch (event.type) {
        case "decompose": {
          stopSpinner();
          console.log(
            chalk.cyan("> ") +
              chalk.bold(`Decomposed into ${event.subQuestions.length} sub-questions`),
          );
          for (const q of event.subQuestions) {
            console.log(chalk.dim("   - ") + q);
          }
          console.log();
          swapSpinner("Searching the web");
          break;
        }
        case "search": {
          stopSpinner();
          console.log(
            chalk.cyan("~ ") +
              chalk.dim("Searching: ") +
              event.subQuestion +
              chalk.dim(` (${event.resultsCount} results)`),
          );
          swapSpinner(`Reranking results for: ${event.subQuestion}`);
          break;
        }
        case "rerank": {
          stopSpinner();
          console.log(
            chalk.cyan("↑ ") +
              chalk.dim("Reranked: ") +
              event.subQuestion +
              chalk.dim(` -> ${event.topResult}`),
          );
          swapSpinner("Working");
          break;
        }
        case "synthesize": {
          if (!synthesisStarted) {
            stopSpinner();
            console.log();
            console.log(chalk.cyan("* ") + chalk.bold("Synthesis"));
            console.log();
            synthesisStarted = true;
          }
          process.stdout.write(event.chunk);
          break;
        }
        case "error": {
          stopSpinner();
          console.error();
          console.error(chalk.red("Error: ") + event.message);
          process.exit(1);
          return;
        }
        case "done": {
          stopSpinner();
          console.log();
          console.log();
          console.log(chalk.dim("done."));
          return;
        }
      }
    }
  } catch (err) {
    stopSpinner();
    const message = err instanceof Error ? err.message : String(err);
    console.error(chalk.red("Fatal: ") + message);
    process.exit(1);
  }
}

void main();
