import type { TraceLine } from "../types.js";

type StepTraceProps = {
  lines: TraceLine[];
  activeIndex: number | null;
};

const prefixFor = (line: TraceLine): string => {
  switch (line.kind) {
    case "decompose":
      return ">";
    case "search":
      return "~";
    case "rerank":
      return "↑";
    case "synthesize":
      return "*";
    case "error":
      return "!";
  }
};

const labelFor = (line: TraceLine): string => {
  switch (line.kind) {
    case "decompose":
      return `decomposed into ${line.subQuestions.length} sub-questions`;
    case "search":
      return `searching: ${line.subQuestion} (${line.resultsCount})`;
    case "rerank":
      return `reranked: ${line.subQuestion} → ${line.topResult}`;
    case "synthesize":
      return "synthesizing";
    case "error":
      return line.message;
  }
};

export function StepTrace(props: StepTraceProps): JSX.Element {
  if (props.lines.length === 0) return <></>;
  return (
    <div className="text-xs sm:text-sm leading-relaxed space-y-1">
      {props.lines.map((line, idx) => {
        const isActive = idx === props.activeIndex;
        const isError = line.kind === "error";
        const color = isError
          ? "text-danger"
          : isActive
            ? "text-accent pulse-soft"
            : "text-muted";
        return (
          <div key={idx} className={color}>
            <span className="inline-block w-4 select-none">
              {prefixFor(line)}
            </span>
            <span className="break-words">{labelFor(line)}</span>
            {line.kind === "decompose" && (
              <ul className="mt-1 ml-6 space-y-0.5 text-muted">
                {line.subQuestions.map((q, i) => (
                  <li key={i}>– {q}</li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
