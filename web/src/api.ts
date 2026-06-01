import type { StepEvent } from "./types.js";

const apiUrl = "http://localhost:3001/api/research";

export async function* streamResearch(
  query: string,
  signal: AbortSignal,
): AsyncGenerator<StepEvent> {
  let response: Response;
  try {
    response = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
      signal,
    });
  } catch (err) {
    if (signal.aborted) return;
    throw new Error(
      "Could not connect to the Dispatch server. Make sure it is running on port 3001.",
    );
  }

  if (!response.ok || !response.body) {
    throw new Error(`Server responded with status ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() ?? "";
      for (const part of parts) {
        const event = parseSseChunk(part);
        if (event) yield event;
      }
    }
  } finally {
    reader.releaseLock();
  }
}

function parseSseChunk(chunk: string): StepEvent | null {
  const dataLines = chunk
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trim());
  if (dataLines.length === 0) return null;
  const payload = dataLines.join("\n");
  try {
    return JSON.parse(payload) as StepEvent;
  } catch {
    return null;
  }
}
