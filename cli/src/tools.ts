import { tavily, type TavilyClient } from "@tavily/core";
import { CohereClient } from "cohere-ai";
import { withTimeout, type SearchResult } from "./types.js";

const tavilyTimeoutMs = 15_000;
const cohereTimeoutMs = 30_000;
const searchResultLimit = 5;
const rerankTopN = 3;
const rerankModel = "rerank-v3.5";
const chatModel = "command-a-03-2025";

export function createTavilyClient(apiKey: string): TavilyClient {
  return tavily({ apiKey });
}

export function createCohereClient(apiKey: string): CohereClient {
  return new CohereClient({ token: apiKey });
}

export async function searchWeb(
  client: TavilyClient,
  query: string,
): Promise<SearchResult[]> {
  const response = await withTimeout(
    client.search(query, {
      maxResults: searchResultLimit,
      searchDepth: "basic",
    }),
    tavilyTimeoutMs,
    `Tavily search for "${query}"`,
  );
  return response.results.map((r) => ({
    title: r.title ?? "Untitled",
    url: r.url,
    content: r.content ?? "",
  }));
}

export async function rerankResults(
  client: CohereClient,
  query: string,
  results: SearchResult[],
): Promise<SearchResult[]> {
  if (results.length === 0) return [];
  const documents = results.map((r) => `${r.title}\n\n${r.content}`);
  const response = await withTimeout(
    client.rerank({
      model: rerankModel,
      query,
      documents,
      topN: Math.min(rerankTopN, results.length),
    }),
    cohereTimeoutMs,
    `Cohere rerank for "${query}"`,
  );
  return response.results.map((r) => results[r.index]).filter((r): r is SearchResult => Boolean(r));
}

export async function decomposeQuery(
  client: CohereClient,
  query: string,
): Promise<string[]> {
  const preamble =
    "You are a research planner. Decompose the user's research query into exactly 3 to 5 focused sub-questions that together comprehensively cover the topic. Respond ONLY with a raw JSON array of strings. No prose, no markdown fences, no keys. Example: [\"first sub-question\", \"second sub-question\", \"third sub-question\"].";
  const response = await withTimeout(
    client.chat({
      model: chatModel,
      preamble,
      message: query,
      temperature: 0.2,
    }),
    cohereTimeoutMs,
    "Cohere decompose call",
  );
  const text = response.text.trim();
  const cleaned = stripCodeFences(text);
  const parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed)) {
    throw new Error("Decompose response was not a JSON array");
  }
  const subQuestions = parsed.filter((s): s is string => typeof s === "string");
  if (subQuestions.length < 3 || subQuestions.length > 5) {
    throw new Error(
      `Decompose returned ${subQuestions.length} sub-questions; expected 3 to 5`,
    );
  }
  return subQuestions;
}

export async function* synthesizeAnswer(
  client: CohereClient,
  query: string,
  contextBlock: string,
): AsyncGenerator<string> {
  const preamble =
    "You are a research synthesizer. Using only the provided sources, write a comprehensive, well-structured answer to the user's query. Use clear markdown section headings. Cite sources inline as [n] matching the source numbers in the context. Note disagreements between sources when relevant. Do not invent facts not present in the sources.";
  const message = `Query: ${query}\n\nSources:\n${contextBlock}`;
  const stream = await withTimeout(
    client.chatStream({
      model: chatModel,
      preamble,
      message,
      temperature: 0.3,
    }),
    cohereTimeoutMs,
    "Cohere synthesize call",
  );
  for await (const event of stream) {
    if (event.eventType === "text-generation") {
      yield event.text;
    }
  }
}

function stripCodeFences(text: string): string {
  const fenceMatch = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  if (fenceMatch && fenceMatch[1]) return fenceMatch[1].trim();
  return text;
}
