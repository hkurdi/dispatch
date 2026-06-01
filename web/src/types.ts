export type StepEvent =
  | { type: "decompose"; subQuestions: string[] }
  | { type: "search"; subQuestion: string; resultsCount: number }
  | { type: "rerank"; subQuestion: string; topResult: string }
  | { type: "synthesize"; chunk: string }
  | { type: "error"; message: string }
  | { type: "done" };

export type UiStatus = "idle" | "loading" | "streaming" | "error" | "done";

export type TraceLine =
  | { kind: "decompose"; subQuestions: string[] }
  | { kind: "search"; subQuestion: string; resultsCount: number }
  | { kind: "rerank"; subQuestion: string; topResult: string }
  | { kind: "synthesize" }
  | { kind: "error"; message: string };
