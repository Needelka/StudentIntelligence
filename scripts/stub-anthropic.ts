/**
 * TEST HARNESS ONLY — not part of the product.
 * A tiny local server that speaks the Anthropic Messages wire format so the app's AI plumbing
 * (tool loop, JSON validation, error paths) can be exercised without a real key.
 * It is never used at runtime; the app talks to it only when ANTHROPIC_BASE_URL points here.
 */
import http from "node:http";

export function startStub(port: number, mode: { fail?: boolean } = {}) {
  const calls: string[] = [];
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const send = (status: number, body: unknown) => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(body));
      };
      if (mode.fail) return send(401, { error: { message: "invalid x-api-key" } });
      const body = JSON.parse(raw);
      const msgs = body.messages as { role: string; content: any }[];
      const last = msgs[msgs.length - 1];
      const lastStr = typeof last.content === "string" ? last.content : JSON.stringify(last.content);
      if (body.tools) {
        const hasResult = Array.isArray(last.content) && last.content.some((b: any) => b.type === "tool_result");
        if (!hasResult) {
          calls.push("advisor:tool_use");
          return send(200, {
            stop_reason: "tool_use",
            content: [{ type: "tool_use", id: "tu_1", name: "search_opportunities", input: { status: "open" } }],
          });
        }
        calls.push("advisor:final");
        return send(200, {
          stop_reason: "end_turn",
          content: [{ type: "text", text: "From the database: [[opp:yygs-2027]] is open. Also [[opp:made-up-999]] should be stripped." }],
        });
      }
      if (lastStr.includes("Essay text")) {
        calls.push("essay");
        const dims = ["structure", "clarity", "voice", "language"].map((id) => ({
          id,
          assessment: `stub ${id}`,
          strengths: ["ok"],
          suggestions: [{ quote: id === "voice" ? "Technology is very important in the modern world" : "THIS QUOTE IS NOT IN THE ESSAY", advice: "be specific" }],
        }));
        return send(200, {
          stop_reason: "end_turn",
          content: [{ type: "text", text: JSON.stringify({ summary: "stub", dimensions: dims, grammar: [{ original: "NOT IN TEXT", suggestion: "x", reason: "y" }], questions: ["Why?"] }) }],
        });
      }
      if (lastStr.includes('"recommendations"')) {
        calls.push("nextmove");
        const ids = [...lastStr.matchAll(/"id":"([a-z0-9-]+)"/g)].map((m) => m[1]);
        return send(200, {
          stop_reason: "end_turn",
          content: [{ type: "text", text: JSON.stringify({ items: ids.map((id) => ({ id, whyItMatters: "stub why", firstStep: "stub step" })) }) }],
        });
      }
      calls.push("unknown");
      send(200, { stop_reason: "end_turn", content: [{ type: "text", text: "{}" }] });
    });
  });
  return new Promise<{ close: () => void; calls: string[] }>((resolve) => server.listen(port, () => resolve({ close: () => server.close(), calls })));
}

/** Same idea for Groq: speaks the OpenAI chat-completions format and checks that the app translated its request correctly. */
export function startGroqStub(port: number) {
  const calls: string[] = [];
  const problems: string[] = [];
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const send = (status: number, body: unknown) => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(body));
      };
      if (req.url === "/models") return send(200, { data: [{ id: "openai/gpt-oss-120b" }] });
      if (req.url !== "/chat/completions") return send(404, { error: { message: "wrong path " + req.url } });
      if (req.headers.authorization !== "Bearer gsk-test") return send(401, { error: { message: "bad key" } });
      const body = JSON.parse(raw);
      if (body.model === "llama-3.3-70b-versatile") {
        calls.push("retired");
        return send(404, { error: { message: "The model `llama-3.3-70b-versatile` has been decommissioned." } });
      }
      const msgs = body.messages as { role: string; content?: string; tool_calls?: any[]; tool_call_id?: string }[];
      if (msgs[0]?.role !== "system") problems.push("first message is not system");
      const answer = (message: object, finish = "stop") => send(200, { choices: [{ message: { role: "assistant", ...message }, finish_reason: finish }] });
      const last = msgs[msgs.length - 1];
      if (body.tools) {
        const t = body.tools[0];
        if (t?.type !== "function" || !t.function?.parameters || !t.function?.name) problems.push("tool not in OpenAI function format");
        if (last.role !== "tool") {
          calls.push("advisor:tool_calls");
          return answer({ content: null, tool_calls: [{ id: "call_1", type: "function", function: { name: "search_opportunities", arguments: JSON.stringify({ status: "open" }) } }] }, "tool_calls");
        }
        const prev = msgs[msgs.length - 2];
        if (prev?.role !== "assistant" || !prev.tool_calls?.[0] || last.tool_call_id !== "call_1") problems.push("tool result not linked to the tool call");
        calls.push("advisor:final");
        return answer({ content: "From the database: [[opp:yygs-2027]] is open." });
      }
      if ((last.content ?? "").includes("Essay text")) {
        calls.push("essay");
        const dims = ["structure", "clarity", "voice", "language"].map((id) => ({ id, assessment: `groq ${id}`, strengths: ["ok"], suggestions: [] }));
        return answer({ content: JSON.stringify({ summary: "groq", dimensions: dims, grammar: [], questions: ["Why?"] }) });
      }
      calls.push("unknown");
      answer({ content: "{}" });
    });
  });
  return new Promise<{ close: () => void; calls: string[]; problems: string[] }>((resolve) => server.listen(port, () => resolve({ close: () => server.close(), calls, problems })));
}
