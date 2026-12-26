import { aiConfigured, config } from "../config";

/** Thrown when no API key is configured. Routes translate it to a setup screen, never a fake answer. */
export class AiNotConfigured extends Error {
  constructor() {
    super(config.ai.provider === "groq" ? "GROQ_API_KEY is not set" : "ANTHROPIC_API_KEY is not set");
  }
}
export class AiError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

export type ContentBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean };

export interface ApiMessage {
  role: "user" | "assistant";
  content: string | ContentBlock[];
}
export interface ToolDef {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}
interface ApiResponse {
  content: ContentBlock[];
  stop_reason: string;
}

const KEY_NAME = () => (config.ai.provider === "groq" ? "GROQ_API_KEY" : "ANTHROPIC_API_KEY");
const MODEL_NAME = () => (config.ai.provider === "groq" ? "GROQ_MODEL" : "ANTHROPIC_MODEL");

/* ── Groq speaks the OpenAI chat-completions format; the app's internal shape is Anthropic's. These two
      functions translate in both directions so the advisor's tool loop does not care who answers. ── */
interface GroqMessage {
  role: "system" | "user" | "assistant" | "tool";
  content?: string | null;
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
}
function toGroq(p: { model: string; max_tokens: number; system: string; messages: ApiMessage[]; tools?: ToolDef[] }) {
  const messages: GroqMessage[] = [{ role: "system", content: p.system }];
  for (const m of p.messages) {
    if (typeof m.content === "string") {
      messages.push({ role: m.role, content: m.content });
      continue;
    }
    if (m.role === "assistant") {
      const text = m.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("\n");
      const calls = m.content.filter((b): b is Extract<ContentBlock, { type: "tool_use" }> => b.type === "tool_use");
      messages.push({
        role: "assistant",
        content: text || null,
        ...(calls.length ? { tool_calls: calls.map((c) => ({ id: c.id, type: "function" as const, function: { name: c.name, arguments: JSON.stringify(c.input) } })) } : {}),
      });
    } else {
      for (const b of m.content) {
        if (b.type === "tool_result") messages.push({ role: "tool", tool_call_id: b.tool_use_id, content: b.content });
        else if (b.type === "text") messages.push({ role: "user", content: b.text });
      }
    }
  }
  return {
    model: p.model,
    max_tokens: p.max_tokens,
    messages,
    ...(p.tools?.length ? { tools: p.tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.input_schema } })), tool_choice: "auto" } : {}),
  };
}
function fromGroq(j: { choices?: { message?: { content?: string | null; tool_calls?: { id: string; function: { name: string; arguments: string } }[] }; finish_reason?: string }[] }): ApiResponse {
  const msg = j.choices?.[0]?.message;
  if (!msg) throw new AiError("The AI provider returned an empty response.");
  const content: ContentBlock[] = [];
  if (msg.content) content.push({ type: "text", text: msg.content });
  for (const c of msg.tool_calls ?? []) {
    let input: Record<string, unknown> = {};
    try {
      input = JSON.parse(c.function.arguments || "{}");
    } catch {
      /* the model produced malformed arguments: run the tool with none rather than invent any */
    }
    content.push({ type: "tool_use", id: c.id, name: c.function.name, input });
  }
  return { content, stop_reason: msg.tool_calls?.length ? "tool_use" : "end_turn" };
}

async function post(body: unknown, attempt = 0): Promise<ApiResponse> {
  if (!aiConfigured()) throw new AiNotConfigured();
  const groq = config.ai.provider === "groq";
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), config.ai.timeoutMs);
  try {
    const res = await fetch(groq ? `${config.ai.baseUrl}/chat/completions` : `${config.ai.baseUrl}/v1/messages`, {
      method: "POST",
      headers: groq
        ? { "content-type": "application/json", authorization: `Bearer ${config.ai.apiKey}` }
        : { "content-type": "application/json", "x-api-key": config.ai.apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify(groq ? toGroq(body as Parameters<typeof toGroq>[0]) : body),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      // Groq's Llama models now and then emit a malformed tool call, which comes back as a 400 that a retry usually clears.
      const retryable = res.status === 429 || res.status >= 500 || (groq && res.status === 400);
      if (retryable && attempt < 1) {
        await new Promise((r) => setTimeout(r, 900));
        return post(body, attempt + 1);
      }
      let detail = "";
      try {
        const j = (await res.json()) as { error?: { message?: string } };
        detail = j?.error?.message ?? "";
      } catch {
        /* non-JSON error body */
      }
      const friendly =
        res.status === 401
          ? `The AI provider rejected the API key. Check ${KEY_NAME()}.`
          : res.status === 429
            ? "The AI provider is rate-limiting requests. Try again in a moment."
            : res.status === 404
              ? `The AI model "${config.ai.model}" was not found. Check ${MODEL_NAME()}.`
              : `The AI provider returned an error (${res.status}).${detail ? " " + detail : ""}`;
      throw new AiError(friendly, res.status);
    }
    const json = await res.json();
    return groq ? fromGroq(json as Parameters<typeof fromGroq>[0]) : (json as ApiResponse);
  } catch (e) {
    if (e instanceof AiError || e instanceof AiNotConfigured) throw e;
    if ((e as Error)?.name === "AbortError") throw new AiError("The AI request timed out. Please try again.");
    if (attempt < 1) {
      await new Promise((r) => setTimeout(r, 900));
      return post(body, attempt + 1);
    }
    throw new AiError("Could not reach the AI provider. Check your network connection.");
  } finally {
    clearTimeout(timer);
  }
}

export interface CreateParams {
  system: string;
  messages: ApiMessage[];
  tools?: ToolDef[];
  maxTokens?: number;
}

export function createMessage(p: CreateParams) {
  return post({
    model: config.ai.model,
    max_tokens: p.maxTokens ?? 1500,
    system: p.system,
    messages: p.messages,
    ...(p.tools?.length ? { tools: p.tools } : {}),
  });
}

/** Single-turn text completion. */
export async function complete(p: CreateParams): Promise<{ text: string }> {
  const res = await createMessage(p);
  const text = res.content
    .filter((b): b is Extract<ContentBlock, { type: "text" }> => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
  if (!text) throw new AiError("The AI returned an empty response.");
  return { text };
}
