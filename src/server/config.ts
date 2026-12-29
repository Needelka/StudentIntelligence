import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// Load .env if present (Node ≥ 20.12). Real environment variables always win.
const envFile = path.join(root, ".env");
if (existsSync(envFile)) {
  try {
    process.loadEnvFile(envFile);
  } catch {
    /* an unreadable .env must not crash the server; AI simply stays unconfigured */
  }
}

export const config = {
  root,
  port: Number(process.env.PORT ?? 3000),
  production: process.env.NODE_ENV === "production",
  dbPath: process.env.DB_PATH || path.join(root, "data", "app.db"),
  dataFile: path.join(root, "data", "opportunities.json"),
  ai: (() => {
    const groqKey = (process.env.GROQ_API_KEY ?? "").trim();
    const anthKey = (process.env.ANTHROPIC_API_KEY ?? "").trim();
    // AI_PROVIDER wins; otherwise a Groq key selects Groq, else Anthropic.
    const asked = (process.env.AI_PROVIDER ?? "").trim().toLowerCase();
    const provider: "groq" | "anthropic" = asked === "groq" || asked === "anthropic" ? asked : groqKey ? "groq" : "anthropic";
    return provider === "groq"
      ? {
          provider,
          apiKey: groqKey,
          model: (process.env.GROQ_MODEL || "openai/gpt-oss-120b").trim(),
          visionModel: (process.env.GROQ_VISION_MODEL || "qwen/qwen3.8-27b").trim(),
          baseUrl: (process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/$/, ""),
          timeoutMs: Number(process.env.AI_TIMEOUT_MS ?? 60_000),
        }
      : {
          provider,
          apiKey: anthKey,
          model: (process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5").trim(),
          visionModel: (process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5").trim(),
          baseUrl: (process.env.ANTHROPIC_BASE_URL ?? "https://api.anthropic.com").replace(/\/$/, ""),
          timeoutMs: Number(process.env.AI_TIMEOUT_MS ?? 60_000),
        };
  })(),
  /** Public base URL used in emails and the Google redirect. Render sets RENDER_EXTERNAL_URL automatically. */
  appUrl: (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "").trim().replace(/\/$/, ""),
  mail: {
    resendKey: (process.env.RESEND_API_KEY ?? "").trim(),
    from: (process.env.EMAIL_FROM || "StudentRise <onboarding@resend.dev>").trim(),
    /** Tests only: append every outgoing email to this file instead of calling Resend. */
    captureFile: process.env.MAIL_CAPTURE_FILE ?? "",
  },
  google: {
    clientId: (process.env.GOOGLE_CLIENT_ID ?? "").trim(),
    clientSecret: (process.env.GOOGLE_CLIENT_SECRET ?? "").trim(),
    authUrl: process.env.GOOGLE_AUTH_URL ?? "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: process.env.GOOGLE_TOKEN_URL ?? "https://oauth2.googleapis.com/token",
  },
  /** For tests only: pretend "now" is a specific moment. */
  nowOverride: process.env.NOW_OVERRIDE ?? null,
};

export function aiConfigured(): boolean {
  return config.ai.apiKey.length > 0;
}

export function now(): Date {
  return config.nowOverride ? new Date(config.nowOverride) : new Date();
}

export const mailConfigured = () => config.mail.resendKey.length > 0 || config.mail.captureFile.length > 0;
export const googleConfigured = () => config.google.clientId.length > 0 && config.google.clientSecret.length > 0;
