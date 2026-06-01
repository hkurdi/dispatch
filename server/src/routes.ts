import type { FastifyInstance } from "fastify";
import { runAgent } from "@dispatch/cli/src/agent.js";
import type { StepEvent } from "@dispatch/cli/src/types.js";

type ResearchBody = { query?: unknown };

export function registerRoutes(
  app: FastifyInstance,
  cohereApiKey: string,
  tavilyApiKey: string,
): void {
  app.post("/api/research", async (request, reply) => {
    const body = request.body as ResearchBody | undefined;
    const query =
      typeof body?.query === "string" ? body.query.trim() : "";
    if (query.length === 0) {
      return reply
        .status(400)
        .send({ error: "Missing or invalid 'query' field" });
    }

    reply.hijack();
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      "Access-Control-Allow-Origin": "http://localhost:5173",
    });
    reply.raw.write(": connected\n\n");

    const sendEvent = (event: StepEvent): void => {
      reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    let clientDisconnected = false;
    reply.raw.on("close", () => {
      clientDisconnected = true;
    });

    try {
      for await (const event of runAgent(query, {
        cohereApiKey,
        tavilyApiKey,
      })) {
        if (clientDisconnected) break;
        sendEvent(event);
        if (event.type === "error" || event.type === "done") break;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (!clientDisconnected) sendEvent({ type: "error", message });
    } finally {
      if (!clientDisconnected) reply.raw.end();
    }
  });

  app.get("/api/health", async () => ({ ok: true }));
}
