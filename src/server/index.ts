import express from "express";
import path from "node:path";
import { existsSync } from "node:fs";
import { aiConfigured, config, googleConfigured, mailConfigured } from "./config";
import { allOpportunities, loadOpportunities } from "./opportunities";
import { startSync } from "./sync";
import { buildRouter } from "./routes";

// Fail fast on bad data before accepting any traffic.
const data = loadOpportunities();

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1); // behind Render's proxy: correct client IP and https detection
app.use(["/api/advisor/chat", "/api/interview"], express.json({ limit: "17mb" })); // attached files
app.use(express.json({ limit: "1mb" }));
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});
app.use("/api", buildRouter());

async function mountFrontend() {
  if (config.production) {
    const dist = path.join(config.root, "dist");
    if (!existsSync(path.join(dist, "index.html"))) {
      console.error("No production build found. Run `npm run build` first (or use `npm run dev`).");
      process.exit(1);
    }
    app.use(express.static(dist, { index: false, redirect: false, maxAge: "1h" }));
    // unknown addresses still get the app (it draws the "not found" page), with an honest status code
    const PAGE = /^(\/(signin|signup|forgot|reset|verify|3d|privacy|team|onboarding|ustoz|advice|advisor|growth|plan|compare|profile|roadmap)|\/opportunities(\/[a-z0-9-]+)?)?\/?$/;
    const code = (rest: string) => (PAGE.test(rest) ? 200 : 404);
    app.get(/^\/(en|ru|uz)(\/.*)?$/, (req, res) => res.status(code(req.path.slice(3))).sendFile(path.join(dist, req.path.split("/")[1], "index.html")));
    app.get(/^(?!\/api\/).*/, (req, res) => res.status(code(req.path)).sendFile(path.join(dist, "index.html")));
  } else {
    const { createServer } = await import("vite");
    const vite = await createServer({
      root: config.root,
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }
}

await mountFrontend();

app.listen(config.port, () => {
  startSync();
  console.log(`\nStudentRise running on http://localhost:${config.port}`);
  console.log(`  opportunities: ${allOpportunities().length} (${data.items.length} hand-checked, ${data.verifiedOn})`);
  console.log(`  AI advisor: ${aiConfigured() ? `enabled (${config.ai.provider}: ${config.ai.model})` : "NOT configured — set GROQ_API_KEY (or ANTHROPIC_API_KEY)"}`);
  console.log(`  email (Resend): ${mailConfigured() ? "enabled" : "NOT configured — set RESEND_API_KEY"}`);
  console.log(`  Google sign-in: ${googleConfigured() ? "enabled" : "NOT configured — set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET"}`);
  console.log(`  database: ${config.dbPath}\n`);
});
