import {
  createCohereClient,
  createTavilyClient,
  decomposeQuery,
  rerankResults,
  searchWeb,
  synthesizeAnswer,
} from "./tools.js";
import type {
  AgentConfig,
  RerankedGroup,
  SearchResult,
  StepEvent,
} from "./types.js";

export async function* runAgent(
  query: string,
  config: AgentConfig,
): AsyncGenerator<StepEvent> {
  const cohere = createCohereClient(config.cohereApiKey);
  const tavily = createTavilyClient(config.tavilyApiKey);

  let subQuestions: string[];
  try {
    subQuestions = await decomposeQuery(cohere, query);
  } catch (err) {
    yield { type: "error", message: formatError("Decompose failed", err) };
    return;
  }
  yield { type: "decompose", subQuestions };

  const reranked: RerankedGroup[] = [];
  for (const subQuestion of subQuestions) {
    let results: SearchResult[];
    try {
      results = await searchWeb(tavily, subQuestion);
    } catch (err) {
      yield { type: "error", message: formatError("Search failed", err) };
      return;
    }
    yield {
      type: "search",
      subQuestion,
      resultsCount: results.length,
    };

    let topResults: SearchResult[];
    try {
      topResults = await rerankResults(cohere, subQuestion, results);
    } catch (err) {
      yield { type: "error", message: formatError("Rerank failed", err) };
      return;
    }
    const topResult = topResults[0]?.title ?? "(no results)";
    yield { type: "rerank", subQuestion, topResult };
    reranked.push({ subQuestion, results: topResults });
  }

  const contextBlock = buildContextBlock(reranked);

  try {
    for await (const chunk of synthesizeAnswer(cohere, query, contextBlock)) {
      yield { type: "synthesize", chunk };
    }
  } catch (err) {
    yield { type: "error", message: formatError("Synthesis failed", err) };
    return;
  }

  yield { type: "done" };
}

function buildContextBlock(groups: RerankedGroup[]): string {
  const lines: string[] = [];
  let sourceCounter = 1;
  for (const group of groups) {
    lines.push(`### Sub-question: ${group.subQuestion}`);
    for (const result of group.results) {
      lines.push(
        `Source [${sourceCounter}]: ${result.title}`,
        `URL: ${result.url}`,
        `Snippet: ${result.content}`,
        "",
      );
      sourceCounter += 1;
    }
  }
  return lines.join("\n");
}

function formatError(label: string, err: unknown): string {
  if (err instanceof Error) return `${label}: ${err.message}`;
  return `${label}: ${String(err)}`;
}
