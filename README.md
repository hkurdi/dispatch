# Dispatch

[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Bun](https://img.shields.io/badge/Bun-000000?logo=bun&logoColor=fbf0df)](https://bun.sh/)
[![React](https://img.shields.io/badge/React-20232a?logo=react&logoColor=61dafb)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-06b6d4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Cohere](https://img.shields.io/badge/Cohere-39594d?logo=cohere&logoColor=white)](https://cohere.com/)
[![Fastify](https://img.shields.io/badge/Fastify-000000?logo=fastify&logoColor=white)](https://fastify.dev/)

> An agentic research tool that decomposes a query into focused sub-questions, searches the web for each, reranks the results by semantic relevance, and synthesizes a structured, cited answer in real time. Built on Cohere Command and Rerank with Tavily for retrieval and a streaming Fastify backend behind a terminal-aesthetic React UI.

---

## How It Works

Dispatch runs a 4-step agent pipeline as a streaming async generator. Every step is emitted as a structured event so the CLI and web UI render progress live:

1. **Decompose** — Cohere Command turns the query into 3 to 5 focused sub-questions.
2. **Search** — Tavily retrieves the top 5 web results for each sub-question.
3. **Rerank** — Cohere Rerank reorders results by semantic relevance to the sub-question; the top 3 per sub-question are kept.
4. **Synthesize** — Cohere Command takes the original query plus the reranked sources and streams a structured, cited answer back token by token.

Every Cohere call is wrapped with a 30 second timeout and every Tavily call with a 15 second timeout. Failures emit a structured error event and stop the stream cleanly.

---

## Project Layout

```
dispatch/
  cli/      research agent + interactive CLI
  server/   Fastify SSE server that wraps the agent
  web/      React + Vite + Tailwind front end
  .env      Cohere + Tavily keys (gitignored)
```

---

## Setup

### 1. Install

```bash
git clone <your repo url> dispatch
cd dispatch
bun install
```

A single `bun install` at the root installs dependencies for all three workspaces (cli, server, web).

### 2. Configure keys

Copy the template and fill in your API keys:

```bash
cp .env.example .env
```

```
COHERE_API_KEY=your-cohere-key
TAVILY_API_KEY=your-tavily-key
```

Get a Cohere key at <https://dashboard.cohere.com> and a Tavily key at <https://tavily.com>.

### 3. Run the CLI

```bash
bun run cli "the future of AI in healthcare"
```

### 4. Run the server + web UI together

```bash
bun run dev
```

This boots the Fastify server on `http://localhost:3001` and the Vite dev server on `http://localhost:5173` in a single terminal, with each stream labeled and color-coded.

---

## Example CLI Output

```
dispatch :: what is server-sent events

> Decomposed into 4 sub-questions
   - What is the technical definition of server-sent events?
   - How does SSE differ from WebSockets and polling?
   - What browser and server support exists for SSE?
   - What are practical use cases for SSE?

~ Searching: What is the technical definition of server-sent events? (5 results)
↑ Reranked: What is the technical definition of server-sent events? -> Using server-sent events - MDN
~ Searching: How does SSE differ from WebSockets and polling? (5 results)
↑ Reranked: How does SSE differ from WebSockets and polling? -> When should you use SSE vs Polling vs WebSockets?
~ Searching: What browser and server support exists for SSE? (5 results)
↑ Reranked: What browser and server support exists for SSE? -> EventSource - Web APIs | MDN
~ Searching: What are practical use cases for SSE? (5 results)
↑ Reranked: What are practical use cases for SSE? -> Real-time updates with Server-Sent Events

* Synthesis

## What Server-Sent Events Are

Server-sent events (SSE) are a unidirectional streaming protocol built on top of HTTP that lets a server push text-formatted updates to a client over a single long-lived connection [1, 3]. ...

done.
```

---

## Streaming Endpoint

`POST /api/research` accepts `{ "query": "<text>" }` and streams `text/event-stream` events in the form:

```
data: {"type":"decompose","subQuestions":["...","..."]}

data: {"type":"search","subQuestion":"...","resultsCount":5}

data: {"type":"rerank","subQuestion":"...","topResult":"..."}

data: {"type":"synthesize","chunk":"..."}

data: {"type":"done"}
```

Errors arrive as `{ "type": "error", "message": "..." }` and the stream closes cleanly.

---

## Deployment

`netlify.toml` is wired for deploying just the web UI to Netlify. The Fastify server runs locally; the web UI gracefully shows a connection error when the server is unreachable.

---

## Credits

Built on Cohere's Command and Rerank APIs for query decomposition, semantic reranking, and answer synthesis, and Tavily for live web search.
