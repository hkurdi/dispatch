import { useCallback, useEffect, useRef, useState } from "react";
import { streamResearch } from "./api.js";
import { FinalAnswer } from "./components/FinalAnswer.js";
import { SearchBar } from "./components/SearchBar.js";
import { StepTrace } from "./components/StepTrace.js";
import type { StepEvent, TraceLine, UiStatus } from "./types.js";

export function App(): JSX.Element {
  const [status, setStatus] = useState<UiStatus>("idle");
  const [traceLines, setTraceLines] = useState<TraceLine[]>([]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [answer, setAnswer] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sessionIdRef = useRef(0);

  const closeStream = useCallback((): void => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  useEffect(() => closeStream, [closeStream]);

  const handleSubmit = useCallback(
    async (query: string): Promise<void> => {
      closeStream();
      sessionIdRef.current += 1;
      const mySession = sessionIdRef.current;
      const controller = new AbortController();
      abortRef.current = controller;

      setTraceLines([]);
      setActiveIndex(null);
      setAnswer("");
      setErrorMessage(null);
      setStatus("loading");

      try {
        for await (const event of streamResearch(query, controller.signal)) {
          if (mySession !== sessionIdRef.current) return;
          applyEvent(event, {
            setStatus,
            setTraceLines,
            setActiveIndex,
            setAnswer,
            setErrorMessage,
          });
          if (event.type === "done" || event.type === "error") return;
        }
      } catch (err) {
        if (mySession !== sessionIdRef.current) return;
        if (controller.signal.aborted) return;
        const message =
          err instanceof Error
            ? err.message
            : "Unexpected error contacting the Dispatch server.";
        setErrorMessage(message);
        setStatus("error");
      }
    },
    [closeStream],
  );

  const handleReset = useCallback((): void => {
    closeStream();
    sessionIdRef.current += 1;
    setStatus("idle");
    setTraceLines([]);
    setActiveIndex(null);
    setAnswer("");
    setErrorMessage(null);
  }, [closeStream]);

  const inputDisabled = status === "loading" || status === "streaming";
  const showReset = status === "done" || status === "error";

  return (
    <main className="min-h-screen w-full px-4 sm:px-6 py-10 sm:py-16 flex justify-center">
      <div className="w-full max-w-column flex flex-col gap-8">
        <header className="flex items-baseline justify-between">
          <h1 className="text-accent font-bold tracking-tight text-lg">
            &gt;_ dispatch
          </h1>
          <span className="text-muted text-xs uppercase tracking-widest">
            research
          </span>
        </header>

        <SearchBar
          disabled={inputDisabled}
          autoFocus={status === "idle"}
          onSubmit={handleSubmit}
        />

        {status === "loading" && (
          <div className="text-accent text-xs pulse-soft">
            connecting to dispatch server…
          </div>
        )}

        {errorMessage && status === "error" && (
          <div className="text-danger text-sm border-l-2 border-danger pl-3">
            {errorMessage}
          </div>
        )}

        {traceLines.length > 0 && (
          <StepTrace lines={traceLines} activeIndex={activeIndex} />
        )}

        {(answer.length > 0 || status === "streaming") && (
          <FinalAnswer text={answer} streaming={status === "streaming"} />
        )}

        {showReset && (
          <button
            type="button"
            onClick={handleReset}
            className="self-start text-muted text-xs hover:text-fg hover:underline transition-colors"
          >
            new search
          </button>
        )}
      </div>
    </main>
  );
}

type Setters = {
  setStatus: (s: UiStatus) => void;
  setTraceLines: React.Dispatch<React.SetStateAction<TraceLine[]>>;
  setActiveIndex: (n: number | null) => void;
  setAnswer: React.Dispatch<React.SetStateAction<string>>;
  setErrorMessage: (s: string | null) => void;
};

function applyEvent(event: StepEvent, s: Setters): void {
  switch (event.type) {
    case "decompose": {
      s.setStatus("streaming");
      s.setTraceLines((prev) => {
        const next: TraceLine[] = [
          ...prev,
          { kind: "decompose", subQuestions: event.subQuestions },
        ];
        s.setActiveIndex(next.length - 1);
        return next;
      });
      break;
    }
    case "search": {
      s.setTraceLines((prev) => {
        const next: TraceLine[] = [
          ...prev,
          {
            kind: "search",
            subQuestion: event.subQuestion,
            resultsCount: event.resultsCount,
          },
        ];
        s.setActiveIndex(next.length - 1);
        return next;
      });
      break;
    }
    case "rerank": {
      s.setTraceLines((prev) => {
        const next: TraceLine[] = [
          ...prev,
          {
            kind: "rerank",
            subQuestion: event.subQuestion,
            topResult: event.topResult,
          },
        ];
        s.setActiveIndex(next.length - 1);
        return next;
      });
      break;
    }
    case "synthesize": {
      s.setTraceLines((prev) => {
        if (prev.length > 0 && prev[prev.length - 1]?.kind === "synthesize") {
          return prev;
        }
        const next: TraceLine[] = [...prev, { kind: "synthesize" }];
        s.setActiveIndex(next.length - 1);
        return next;
      });
      s.setAnswer((prev) => prev + event.chunk);
      break;
    }
    case "error": {
      s.setTraceLines((prev) => [
        ...prev,
        { kind: "error", message: event.message },
      ]);
      s.setErrorMessage(event.message);
      s.setStatus("error");
      s.setActiveIndex(null);
      break;
    }
    case "done": {
      s.setStatus("done");
      s.setActiveIndex(null);
      break;
    }
  }
}
