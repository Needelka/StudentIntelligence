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
  | { type: "image"; media_type: string; data: string }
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
  content?: string | null | ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[];
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
}
function toGroq(p: { model: string; max_tokens: number; system: string; messages: ApiMessage[]; tools?: ToolDef[]; json?: boolean }) {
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
    } else if (m.content.some((b) => b.type === "image")) {
      messages.push({
        role: "user",
        content: m.content.flatMap((b): Extract<GroqMessage["content"], unknown[]> =>
          b.type === "image" ? [{ type: "image_url" as const, image_url: { url: `data:${b.media_type};base64,${b.data}` } }] : b.type === "text" ? [{ type: "text" as const, text: b.text }] : [],
        ),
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
    ...(p.model.includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
    messages,
    ...(p.json ? { response_format: { type: "json_object" } } : {}),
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

/* Groq retires models from time to time. When the configured one is gone, pick a replacement from the live list. */
const PREFERRED = ["openai/gpt-oss-120b", "openai/gpt-oss-20b"];
let replacement = "";
const isGone = (status: number, detail: string) => (status === 404 || status === 400) && /decommission|does not exist|not found|no longer|deprecat/i.test(detail);
async function findReplacement(current: string): Promise<string> {
  try {
    const res = await fetch(`${config.ai.baseUrl}/models`, { headers: { authorization: `Bearer ${config.ai.apiKey}` }, signal: AbortSignal.timeout(10_000) });
    const ids = ((await res.json()) as { data?: { id: string }[] }).data?.map((m) => m.id) ?? [];
    const pick = PREFERRED.find((m) => m !== current && ids.includes(m)) ?? ids.find((m) => m !== current && /gpt-oss|llama|qwen/i.test(m) && !/guard|whisper|tts|safeguard/i.test(m));
    if (pick) return pick;
  } catch {
    /* fall through to the default */
  }
  return PREFERRED.find((m) => m !== current)!;
}

async function post(body: unknown, attempt = 0): Promise<ApiResponse> {
  if (!aiConfigured()) throw new AiNotConfigured();
  const groq = config.ai.provider === "groq";
  const asked = (body as { model: string }).model;
  const model = (groq && asked === config.ai.model && replacement) || asked;
  if (groq) body = { ...(body as object), model };
  else {
    // Anthropic wants images wrapped in a "source" object and has no JSON switch.
    const { json: _json, messages, ...rest } = body as { json?: boolean; messages: ApiMessage[] };
    body = {
      ...rest,
      messages: messages.map((m) =>
        typeof m.content === "string" ? m : { ...m, content: m.content.map((b) => (b.type === "image" ? { type: "image", source: { type: "base64", media_type: b.media_type, data: b.data } } : b)) },
      ),
    };
  }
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
      let detail = "";
      try {
        const j = (await res.json()) as { error?: { message?: string } };
        detail = j?.error?.message ?? "";
      } catch {
        /* non-JSON error body */
      }
      if (groq && !replacement && model === config.ai.model && isGone(res.status, detail)) {
        replacement = await findReplacement(model);
        console.warn(`[ai] model "${model}" is unavailable, switching to "${replacement}". Update GROQ_MODEL.`);
        return post(body, attempt);
      }
      // Groq's Llama models now and then emit a malformed tool call, which comes back as a 400 that a retry usually clears.
      const retryable = res.status === 429 || res.status >= 500 || (groq && res.status === 400);
      if (retryable && attempt < 1) {
        await new Promise((r) => setTimeout(r, 900));
        return post(body, attempt + 1);
      }
      const friendly =
        res.status === 401
          ? `The AI provider rejected the API key. Check ${KEY_NAME()}.`
          : res.status === 429 || res.status === 413
            ? "The free AI limit is used up for this minute. Try again in a minute."
            : res.status === 404
              ? `The AI model "${model}" was not found. Check ${MODEL_NAME()}.`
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
  model?: string;
  json?: boolean;
}

export function createMessage(p: CreateParams) {
  return post({
    model: p.model ?? config.ai.model,
    max_tokens: p.maxTokens ?? 1500,
    system: p.system,
    messages: p.messages,
    ...(p.tools?.length ? { tools: p.tools } : {}),
    ...(p.json ? { json: true } : {}),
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
