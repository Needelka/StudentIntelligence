import { knownOnly, LANGUAGE_OPTIONS, SKILL_OPTIONS } from "../shared/options";
import { accessSync, constants, mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { config, now } from "./config";
import type {
  Achievement,
  AchievementInput,
  ApplicationRecord,
  ApplicationStatus,
  ChatMessage,
  DocItem,
  Essay,
  Feedback,
  EssayFeedback,
  EssayVersion,
  Goal,
  Interest,
  Profile,
  ProfileInput,
  TaskItem,
} from "../shared/schema";

try {
  mkdirSync(path.dirname(config.dbPath), { recursive: true });
  accessSync(path.dirname(config.dbPath), constants.W_OK);
} catch {
  // e.g. DB_PATH=/var/data/app.db on Render without a persistent disk attached: do not crash-loop.
  const fallback = path.join(config.root, "data", "app.db");
  console.warn(`[db] Cannot write to ${path.dirname(config.dbPath)}. Using ${fallback} instead. Data will NOT survive a redeploy: attach a persistent disk or fix DB_PATH.`);
  (config as { dbPath: string }).dbPath = fallback;
  mkdirSync(path.dirname(fallback), { recursive: true });
}
export const db = new DatabaseSync(config.dbPath);
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  birth_date TEXT,
  country TEXT,
  citizenship TEXT,
  grade INTEGER,
  languages TEXT NOT NULL DEFAULT '[]',
  interests TEXT NOT NULL DEFAULT '[]',
  skills TEXT NOT NULL DEFAULT '[]',
  goals TEXT NOT NULL DEFAULT '',
  current_projects TEXT NOT NULL DEFAULT '',
  onboarded INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS achievements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  organization TEXT NOT NULL DEFAULT '',
  date TEXT,
  description TEXT NOT NULL DEFAULT '',
  evidence_url TEXT,
  skills TEXT NOT NULL DEFAULT '[]',
  tags TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_date TEXT,
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS saved (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  opportunity_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, opportunity_id)
);
CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  opportunity_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'planning',
  deadline TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (user_id, opportunity_id)
);
CREATE TABLE IF NOT EXISTS app_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  due TEXT,
  done INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS app_docs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  have INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS essays (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  prompt TEXT NOT NULL DEFAULT '',
  opportunity_id TEXT,
  content TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS essay_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  essay_id INTEGER NOT NULL REFERENCES essays(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  feedback TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  opportunity_ids TEXT NOT NULL DEFAULT '[]',
  profile_updates TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_user ON chat_messages(user_id, id);
CREATE TABLE IF NOT EXISTS feedback (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  opportunity_id TEXT NOT NULL,
  good INTEGER NOT NULL,
  reasons TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, opportunity_id)
);
`);

/* ───────────── helpers ───────────── */

type Row = Record<string, any>;
const iso = () => now().toISOString();
const json = <T>(s: unknown, fallback: T): T => {
  try {
    return JSON.parse(String(s)) as T;
  } catch {
    return fallback;
  }
};
const get = (sql: string, ...p: any[]) => db.prepare(sql).get(...p) as Row | undefined;
const all = (sql: string, ...p: any[]) => db.prepare(sql).all(...p) as Row[];
const run = (sql: string, ...p: any[]) => db.prepare(sql).run(...p);
const lastId = (r: { lastInsertRowid: number | bigint }) => Number(r.lastInsertRowid);

/* accounts: optional email + password on top of the anonymous session token */
{
  const cols = (db.prepare("PRAGMA table_info(users)").all() as { name: string }[]).map((c) => c.name);
  const taskCols = (db.prepare("PRAGMA table_info(app_tasks)").all() as { name: string }[]).map((c) => c.name);
  if (!taskCols.includes("kind")) db.exec("ALTER TABLE app_tasks ADD COLUMN kind TEXT NOT NULL DEFAULT 'apply'");
  if (!taskCols.includes("stage")) db.exec("ALTER TABLE app_tasks ADD COLUMN stage INTEGER");
  if (!taskCols.includes("how")) db.exec("ALTER TABLE app_tasks ADD COLUMN how TEXT");
  if (!taskCols.includes("ai")) db.exec("ALTER TABLE app_tasks ADD COLUMN ai INTEGER NOT NULL DEFAULT 0");
  const appCols = (db.prepare("PRAGMA table_info(applications)").all() as { name: string }[]).map((c) => c.name);
  if (!appCols.includes("plan_updated")) db.exec("ALTER TABLE applications ADD COLUMN plan_updated TEXT");
  if (!cols.includes("email")) db.exec("ALTER TABLE users ADD COLUMN email TEXT");
  if (!cols.includes("password_hash")) db.exec("ALTER TABLE users ADD COLUMN password_hash TEXT");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS users_email ON users(email) WHERE email IS NOT NULL");
  if (!cols.includes("email_verified")) {
    db.exec("ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0");
    // accounts created before verification existed stay usable
    db.exec("UPDATE users SET email_verified = 1 WHERE email IS NOT NULL");
  }
  if (!cols.includes("google_sub")) db.exec("ALTER TABLE users ADD COLUMN google_sub TEXT");
  if (!cols.includes("picture")) db.exec("ALTER TABLE users ADD COLUMN picture TEXT");
  if (!cols.includes("ielts")) db.exec("ALTER TABLE users ADD COLUMN ielts REAL");
  if (!cols.includes("sat")) db.exec("ALTER TABLE users ADD COLUMN sat INTEGER");
  if (!cols.includes("gender")) db.exec("ALTER TABLE users ADD COLUMN gender TEXT");
  if (!cols.includes("graduation_year")) db.exec("ALTER TABLE users ADD COLUMN graduation_year INTEGER");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS users_google ON users(google_sub) WHERE google_sub IS NOT NULL");
  db.exec(`CREATE TABLE IF NOT EXISTS auth_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL
  )`);
}

/** Run several statements atomically. */
export function tx<T>(fn: () => T): T {
  db.exec("BEGIN");
  try {
    const out = fn();
    db.exec("COMMIT");
    return out;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

/* ───────────── users / profile ───────────── */

function toProfile(r: Row): Profile {
  return {
    id: r.id,
    displayName: r.display_name,
    birthDate: r.birth_date ?? null,
    country: r.country ?? null,
    citizenship: r.citizenship ?? null,
    grade: r.grade ?? null,
    graduationYear: r.graduation_year ?? null,
    gender: r.gender ?? null,
    ielts: r.ielts ?? null,
    sat: r.sat ?? null,
    languages: knownOnly(LANGUAGE_OPTIONS, json(r.languages, [])),
    interests: json<Interest[]>(r.interests, []),
    skills: knownOnly(SKILL_OPTIONS, json(r.skills, [])),
    goals: r.goals,
    currentProjects: r.current_projects,
    onboarded: !!r.onboarded,
    isDemo: !!r.is_demo,
    email: r.email ?? null,
    picture: r.picture ?? null,
    createdAt: r.created_at,
  };
}

export function createUser(opts: { isDemo?: boolean; displayName?: string } = {}) {
  const id = randomBytes(8).toString("hex");
  const token = randomBytes(24).toString("hex");
  run(
    "INSERT INTO users (id, token, display_name, is_demo, created_at) VALUES (?,?,?,?,?)",
    id,
    token,
    opts.displayName ?? "",
    opts.isDemo ? 1 : 0,
    iso(),
  );
  return { id, token };
}

export function userByToken(token: string): Profile | null {
  const r = get("SELECT * FROM users WHERE token = ?", token);
  return r ? toProfile(r) : null;
}

export function getProfile(userId: string): Profile | null {
  const r = get("SELECT * FROM users WHERE id = ?", userId);
  return r ? toProfile(r) : null;
}

export function updateProfile(userId: string, patch: Partial<ProfileInput>): Profile {
  const cur = getProfile(userId);
  if (!cur) throw new Error("User not found");
  if (patch.ielts !== undefined) run("UPDATE users SET ielts=? WHERE id=?", patch.ielts, userId);
  if (patch.sat !== undefined) run("UPDATE users SET sat=? WHERE id=?", patch.sat, userId);
  if (patch.gender !== undefined) run("UPDATE users SET gender=? WHERE id=?", patch.gender, userId);
  const next = { ...cur, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) } as Profile;
  run(
    `UPDATE users SET display_name=?, birth_date=?, country=?, citizenship=?, grade=?, graduation_year=?, languages=?, interests=?,
       skills=?, goals=?, current_projects=?, onboarded=? WHERE id=?`,
    next.displayName,
    next.birthDate ?? null,
    next.country ?? null,
    next.citizenship ?? null,
    next.grade ?? null,
    next.graduationYear ?? null,
    JSON.stringify(next.languages),
    JSON.stringify(next.interests),
    JSON.stringify(next.skills),
    next.goals,
    next.currentProjects,
    next.onboarded ? 1 : 0,
    userId,
  );
  return getProfile(userId)!;
}

/* ───────────── accounts ───────────── */

export function hashPassword(pw: string): string {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${scryptSync(pw, salt, 64).toString("hex")}`;
}
function checkPassword(pw: string, stored: string): boolean {
  const [, saltHex, hashHex] = stored.split("$");
  if (!saltHex || !hashHex) return false;
  const a = scryptSync(pw, Buffer.from(saltHex, "hex"), 64);
  const b = Buffer.from(hashHex, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
export type UserRow = { id: string; token: string; email: string; display_name: string; password_hash: string | null; email_verified: number };
export const userByEmail = (email: string): UserRow | null => (get("SELECT * FROM users WHERE email = ?", email) as UserRow | undefined) ?? null;
/** Only a verified address counts as taken: an unverified signup must not lock the real owner out. */
export function emailTaken(email: string): boolean {
  return !!get("SELECT 1 AS x FROM users WHERE email = ? AND email_verified = 1", email);
}
/**
 * Creates an account (unverified) or upgrades the given guest. Any older *unverified* row for the same
 * address is dropped first. Returns the user id.
 */
export function registerAccount(email: string, password: string, name: string, existingUserId?: string): string {
  const hash = hashPassword(password);
  return tx(() => {
    run("DELETE FROM users WHERE email = ? AND email_verified = 0 AND id IS NOT ?", email, existingUserId ?? null);
    if (existingUserId) {
      run("UPDATE users SET email=?, password_hash=?, email_verified=0, display_name=CASE WHEN display_name='' THEN ? ELSE display_name END WHERE id=?", email, hash, name, existingUserId);
      return existingUserId;
    }
    const { id } = createUser({ displayName: name });
    run("UPDATE users SET email=?, password_hash=?, email_verified=0 WHERE id=?", email, hash, id);
    return id;
  });
}
export const sessionTokenOf = (userId: string): string => (get("SELECT token FROM users WHERE id = ?", userId) as Row).token;

export type SignInResult = { ok: true; token: string } | { ok: false; reason: "bad_credentials" | "unverified" };
export function signIn(email: string, password: string): SignInResult {
  const r = userByEmail(email);
  if (!r || !r.password_hash) {
    scryptSync(password, "x", 64); // keep timing similar
    return { ok: false, reason: "bad_credentials" };
  }
  if (!checkPassword(password, r.password_hash)) return { ok: false, reason: "bad_credentials" };
  if (!r.email_verified) return { ok: false, reason: "unverified" };
  return { ok: true, token: r.token };
}

/* one-time e-mail tokens (verify / reset). Only a SHA-256 of the token is stored. */
const sha = (t: string) => createHash("sha256").update(t).digest("hex");
export function createAuthToken(userId: string, kind: "verify" | "reset", ttlMs: number): string {
  run("DELETE FROM auth_tokens WHERE user_id = ? AND kind = ?", userId, kind);
  const raw = randomBytes(32).toString("base64url");
  run("INSERT INTO auth_tokens (user_id, kind, token_hash, expires_at, created_at) VALUES (?,?,?,?,?)", userId, kind, sha(raw), new Date(Date.now() + ttlMs).toISOString(), iso());
  return raw;
}
/** Single use: returns the user id and burns the token, or null when unknown / expired / already used. */
export function consumeAuthToken(raw: string, kind: "verify" | "reset"): string | null {
  const r = get("SELECT id, user_id, expires_at, used_at FROM auth_tokens WHERE token_hash = ? AND kind = ?", sha(raw), kind);
  if (!r || r.used_at || new Date(r.expires_at).getTime() < Date.now()) return null;
  run("UPDATE auth_tokens SET used_at = ? WHERE id = ?", iso(), r.id);
  return r.user_id;
}
export const isVerified = (userId: string): boolean => !!get("SELECT 1 AS x FROM users WHERE id = ? AND email_verified = 1", userId);
export const markVerified = (userId: string) => void run("UPDATE users SET email_verified = 1 WHERE id = ?", userId);
export const setPassword = (userId: string, pw: string) => void run("UPDATE users SET password_hash = ?, email_verified = 1 WHERE id = ?", hashPassword(pw), userId);

/** Finds or creates the account for a Google identity. Returns the session token. */
export function googleSignIn(g: { sub: string; email: string; name: string; picture?: string }, keepGuestId?: string): string {
  const token = googleAccount(g, keepGuestId);
  // only Google's own image host; refreshed on every sign-in
  if (g.picture && /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//i.test(g.picture)) run("UPDATE users SET picture = ? WHERE google_sub = ?", g.picture, g.sub);
  return token;
}
function googleAccount(g: { sub: string; email: string; name: string }, keepGuestId?: string): string {
  return tx(() => {
    const bySub = get("SELECT id, token FROM users WHERE google_sub = ?", g.sub);
    if (bySub) return bySub.token as string;
    const byEmail = userByEmail(g.email);
    if (byEmail) {
      // Google vouches for the address. If the local account was never verified, whoever registered it
      // may not own the inbox, so their password is thrown away.
      if (!byEmail.email_verified) run("UPDATE users SET password_hash = NULL WHERE id = ?", byEmail.id);
      run("UPDATE users SET google_sub = ?, email_verified = 1 WHERE id = ?", g.sub, byEmail.id);
      return byEmail.token;
    }
    if (keepGuestId) {
      run("UPDATE users SET email=?, google_sub=?, email_verified=1, display_name=CASE WHEN display_name='' THEN ? ELSE display_name END WHERE id=?", g.email, g.sub, g.name, keepGuestId);
      return sessionTokenOf(keepGuestId);
    }
    const { id, token } = createUser({ displayName: g.name });
    run("UPDATE users SET email=?, google_sub=?, email_verified=1 WHERE id=?", g.email, g.sub, id);
    return token;
  });
}

export function deleteUser(userId: string) {
  run("DELETE FROM users WHERE id = ?", userId);
}

/* ───────────── achievements & goals ───────────── */

const toAchievement = (r: Row): Achievement => ({
  id: r.id,
  kind: r.kind,
  title: r.title,
  organization: r.organization,
  date: r.date ?? null,
  description: r.description,
  evidenceUrl: r.evidence_url ?? null,
  skills: knownOnly(SKILL_OPTIONS, json(r.skills, [])),
  tags: json(r.tags, []),
  createdAt: r.created_at,
});

export const listAchievements = (userId: string): Achievement[] =>
  all("SELECT * FROM achievements WHERE user_id = ? ORDER BY COALESCE(date,'0000') DESC, id DESC", userId).map(toAchievement);

export function addAchievement(userId: string, a: AchievementInput): Achievement {
  const id = lastId(
    run(
      `INSERT INTO achievements (user_id, kind, title, organization, date, description, evidence_url, skills, tags, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      userId,
      a.kind,
      a.title,
      a.organization ?? "",
      a.date ?? null,
      a.description ?? "",
      a.evidenceUrl ?? null,
      JSON.stringify(a.skills ?? []),
      JSON.stringify(a.tags ?? []),
      iso(),
    ),
  );
  return toAchievement(get("SELECT * FROM achievements WHERE id = ?", id)!);
}

export function updateAchievement(userId: string, id: number, a: AchievementInput): Achievement | null {
  const r = run(
    `UPDATE achievements SET kind=?, title=?, organization=?, date=?, description=?, evidence_url=?, skills=?, tags=?
     WHERE id=? AND user_id=?`,
    a.kind,
    a.title,
    a.organization ?? "",
    a.date ?? null,
    a.description ?? "",
    a.evidenceUrl ?? null,
    JSON.stringify(a.skills ?? []),
    JSON.stringify(a.tags ?? []),
    id,
    userId,
  );
  if (!r.changes) return null;
  return toAchievement(get("SELECT * FROM achievements WHERE id = ?", id)!);
}

export const deleteAchievement = (userId: string, id: number) =>
  run("DELETE FROM achievements WHERE id = ? AND user_id = ?", id, userId).changes > 0;

const toGoal = (r: Row): Goal => ({
  id: r.id,
  title: r.title,
  targetDate: r.target_date ?? null,
  done: !!r.done,
  createdAt: r.created_at,
});
export const listGoals = (userId: string): Goal[] =>
  all("SELECT * FROM goals WHERE user_id = ? ORDER BY done ASC, id DESC", userId).map(toGoal);
export function addGoal(userId: string, title: string, targetDate: string | null): Goal {
  const id = lastId(run("INSERT INTO goals (user_id, title, target_date, created_at) VALUES (?,?,?,?)", userId, title, targetDate, iso()));
  return toGoal(get("SELECT * FROM goals WHERE id = ?", id)!);
}
export function patchGoal(userId: string, id: number, patch: { done?: boolean; title?: string; targetDate?: string | null }): Goal | null {
  const cur = get("SELECT * FROM goals WHERE id = ? AND user_id = ?", id, userId);
  if (!cur) return null;
  run(
    "UPDATE goals SET title=?, target_date=?, done=? WHERE id=?",
    patch.title ?? cur.title,
    patch.targetDate === undefined ? cur.target_date : patch.targetDate,
    patch.done === undefined ? cur.done : patch.done ? 1 : 0,
    id,
  );
  return toGoal(get("SELECT * FROM goals WHERE id = ?", id)!);
}
export const deleteGoal = (userId: string, id: number) =>
  run("DELETE FROM goals WHERE id = ? AND user_id = ?", id, userId).changes > 0;

/* ───────────── saved ───────────── */

export const listSaved = (userId: string): string[] =>
  all("SELECT opportunity_id FROM saved WHERE user_id = ? ORDER BY created_at DESC", userId).map((r) => r.opportunity_id);
export const saveOpportunity = (userId: string, oppId: string) =>
  run("INSERT OR IGNORE INTO saved (user_id, opportunity_id, created_at) VALUES (?,?,?)", userId, oppId, iso());
export const unsaveOpportunity = (userId: string, oppId: string) =>
  run("DELETE FROM saved WHERE user_id = ? AND opportunity_id = ?", userId, oppId);

/* ───────────── applications ───────────── */

function hydrateApplication(r: Row): ApplicationRecord {
  const tasks: TaskItem[] = all("SELECT * FROM app_tasks WHERE application_id = ? ORDER BY id", r.id).map((t) => ({
    id: t.id,
    title: t.title,
    due: t.due ?? null,
    kind: t.kind === "prep" ? "prep" : "apply",
    stage: t.stage ?? null,
    how: t.how ?? null,
    ai: !!t.ai,
    done: !!t.done,
  }));
  const docs: DocItem[] = all("SELECT * FROM app_docs WHERE application_id = ? ORDER BY id", r.id).map((d) => ({
    id: d.id,
    name: d.name,
    have: !!d.have,
  }));
  return {
    id: r.id,
    opportunityId: r.opportunity_id,
    status: r.status as ApplicationStatus,
    deadline: r.deadline ?? null,
    notes: r.notes,
    createdAt: r.created_at,
    planUpdated: r.plan_updated ?? null,
    tasks,
    docs,
  };
}

export const listApplications = (userId: string): ApplicationRecord[] =>
  all("SELECT * FROM applications WHERE user_id = ? ORDER BY id DESC", userId).map(hydrateApplication);

export function getApplication(userId: string, id: number): ApplicationRecord | null {
  const r = get("SELECT * FROM applications WHERE id = ? AND user_id = ?", id, userId);
  return r ? hydrateApplication(r) : null;
}

export function applicationForOpportunity(userId: string, oppId: string): ApplicationRecord | null {
  const r = get("SELECT * FROM applications WHERE user_id = ? AND opportunity_id = ?", userId, oppId);
  return r ? hydrateApplication(r) : null;
}

export function createApplication(
  userId: string,
  oppId: string,
  deadline: string | null,
  tasks: { title: string; due?: string | null; kind?: "prep" | "apply"; stage?: number }[],
  docs: string[],
): ApplicationRecord {
  return tx(() => {
    const id = lastId(
      run(
        "INSERT INTO applications (user_id, opportunity_id, status, deadline, created_at) VALUES (?,?,?,?,?)",
        userId,
        oppId,
        "planning",
        deadline,
        iso(),
      ),
    );
    for (const t of tasks) run("INSERT INTO app_tasks (application_id, title, due, kind, stage) VALUES (?,?,?,?,?)", id, t.title, t.due ?? null, t.kind ?? "apply", t.stage ?? null);
    for (const d of docs) run("INSERT INTO app_docs (application_id, name) VALUES (?,?)", id, d);
    return getApplication(userId, id)!;
  });
}

/** New dates for the preparation that is still open. Finished tasks, the application steps and own tasks stay. */
export function rebuildPrep(userId: string, appId: number, tasks: { title: string; due?: string | null; stage?: number }[]): ApplicationRecord | null {
  const cur = getApplication(userId, appId);
  if (!cur) return null;
  const done = cur.tasks.filter((t) => t.kind === "prep" && t.done);
  run("DELETE FROM app_tasks WHERE application_id = ? AND kind = 'prep' AND done = 0", appId);
  for (const t of tasks) {
    if (done.some((d) => d.stage === t.stage || d.title === t.title)) continue;
    run("INSERT INTO app_tasks (application_id, title, due, kind, stage) VALUES (?,?,?,'prep',?)", appId, t.title, t.due ?? null, t.stage ?? null);
  }
  run("UPDATE applications SET plan_updated = ? WHERE id = ?", iso(), appId);
  return getApplication(userId, appId);
}

export function patchApplication(
  userId: string,
  id: number,
  patch: { status?: ApplicationStatus; deadline?: string | null; notes?: string },
): ApplicationRecord | null {
  const cur = get("SELECT * FROM applications WHERE id = ? AND user_id = ?", id, userId);
  if (!cur) return null;
  run(
    "UPDATE applications SET status=?, deadline=?, notes=? WHERE id=?",
    patch.status ?? cur.status,
    patch.deadline === undefined ? cur.deadline : patch.deadline,
    patch.notes ?? cur.notes,
    id,
  );
  return getApplication(userId, id);
}

export const deleteApplication = (userId: string, id: number) =>
  run("DELETE FROM applications WHERE id = ? AND user_id = ?", id, userId).changes > 0;

const ownsApp = (userId: string, appId: number) => !!get("SELECT 1 AS x FROM applications WHERE id = ? AND user_id = ?", appId, userId);

export function addTask(userId: string, appId: number, title: string, due: string | null) {
  if (!ownsApp(userId, appId)) return null;
  run("INSERT INTO app_tasks (application_id, title, due) VALUES (?,?,?)", appId, title, due);
  return getApplication(userId, appId);
}
export function patchTask(userId: string, appId: number, taskId: number, patch: { done?: boolean; title?: string; due?: string | null }) {
  if (!ownsApp(userId, appId)) return null;
  const cur = get("SELECT * FROM app_tasks WHERE id = ? AND application_id = ?", taskId, appId);
  if (!cur) return null;
  run(
    "UPDATE app_tasks SET title=?, due=?, done=? WHERE id=?",
    patch.title ?? cur.title,
    patch.due === undefined ? cur.due : patch.due,
    patch.done === undefined ? cur.done : patch.done ? 1 : 0,
    taskId,
  );
  return getApplication(userId, appId);
}
export function deleteTask(userId: string, appId: number, taskId: number) {
  if (!ownsApp(userId, appId)) return null;
  run("DELETE FROM app_tasks WHERE id = ? AND application_id = ?", taskId, appId);
  return getApplication(userId, appId);
}
export function addDoc(userId: string, appId: number, name: string) {
  if (!ownsApp(userId, appId)) return null;
  run("INSERT INTO app_docs (application_id, name) VALUES (?,?)", appId, name);
  return getApplication(userId, appId);
}
export function patchDoc(userId: string, appId: number, docId: number, have: boolean) {
  if (!ownsApp(userId, appId)) return null;
  run("UPDATE app_docs SET have=? WHERE id=? AND application_id=?", have ? 1 : 0, docId, appId);
  return getApplication(userId, appId);
}
export function deleteDoc(userId: string, appId: number, docId: number) {
  if (!ownsApp(userId, appId)) return null;
  run("DELETE FROM app_docs WHERE id = ? AND application_id = ?", docId, appId);
  return getApplication(userId, appId);
}

/* ───────────── essays ───────────── */

const toEssay = (r: Row): Essay => ({
  id: r.id,
  title: r.title,
  prompt: r.prompt,
  opportunityId: r.opportunity_id ?? null,
  content: r.content,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  versionCount: Number(get("SELECT COUNT(*) AS n FROM essay_versions WHERE essay_id = ?", r.id)?.n ?? 0),
});
export const listEssays = (userId: string): Essay[] =>
  all("SELECT * FROM essays WHERE user_id = ? ORDER BY updated_at DESC", userId).map(toEssay);
export function getEssay(userId: string, id: number): Essay | null {
  const r = get("SELECT * FROM essays WHERE id = ? AND user_id = ?", id, userId);
  return r ? toEssay(r) : null;
}
export function createEssay(userId: string, title: string, prompt: string, opportunityId: string | null): Essay {
  const t = iso();
  const id = lastId(
    run("INSERT INTO essays (user_id, title, prompt, opportunity_id, content, created_at, updated_at) VALUES (?,?,?,?,?,?,?)", userId, title, prompt, opportunityId, "", t, t),
  );
  return getEssay(userId, id)!;
}
export function updateEssay(userId: string, id: number, patch: { title?: string; prompt?: string; content?: string; opportunityId?: string | null }): Essay | null {
  const cur = get("SELECT * FROM essays WHERE id = ? AND user_id = ?", id, userId);
  if (!cur) return null;
  run(
    "UPDATE essays SET title=?, prompt=?, content=?, opportunity_id=?, updated_at=? WHERE id=?",
    patch.title ?? cur.title,
    patch.prompt ?? cur.prompt,
    patch.content ?? cur.content,
    patch.opportunityId === undefined ? cur.opportunity_id : patch.opportunityId,
    iso(),
    id,
  );
  return getEssay(userId, id);
}
export const deleteEssay = (userId: string, id: number) =>
  run("DELETE FROM essays WHERE id = ? AND user_id = ?", id, userId).changes > 0;

const toVersion = (r: Row): EssayVersion => ({
  id: r.id,
  essayId: r.essay_id,
  content: r.content,
  note: r.note,
  createdAt: r.created_at,
  feedback: r.feedback ? json<EssayFeedback | null>(r.feedback, null) : null,
});
export const listVersions = (userId: string, essayId: number): EssayVersion[] =>
  getEssay(userId, essayId)
    ? all("SELECT * FROM essay_versions WHERE essay_id = ? ORDER BY id DESC", essayId).map(toVersion)
    : [];
export function addVersion(userId: string, essayId: number, content: string, note: string): EssayVersion | null {
  if (!getEssay(userId, essayId)) return null;
  const id = lastId(run("INSERT INTO essay_versions (essay_id, content, note, created_at) VALUES (?,?,?,?)", essayId, content, note, iso()));
  return toVersion(get("SELECT * FROM essay_versions WHERE id = ?", id)!);
}
export function latestVersion(userId: string, essayId: number): EssayVersion | null {
  if (!getEssay(userId, essayId)) return null;
  const r = get("SELECT * FROM essay_versions WHERE essay_id = ? ORDER BY id DESC LIMIT 1", essayId);
  return r ? toVersion(r) : null;
}
export function saveFeedback(versionId: number, feedback: EssayFeedback) {
  run("UPDATE essay_versions SET feedback = ? WHERE id = ?", JSON.stringify(feedback), versionId);
}

/* ───────────── chat ───────────── */

const toMessage = (r: Row): ChatMessage => ({
  id: r.id,
  role: r.role,
  content: r.content,
  opportunityIds: json(r.opportunity_ids, []),
  profileUpdates: json(r.profile_updates, []),
  createdAt: r.created_at,
});
export const listMessages = (userId: string, limit = 200): ChatMessage[] =>
  all("SELECT * FROM (SELECT * FROM chat_messages WHERE user_id = ? ORDER BY id DESC LIMIT ?) ORDER BY id ASC", userId, limit).map(toMessage);
export function addMessage(userId: string, role: "user" | "assistant", content: string, opportunityIds: string[] = [], profileUpdates: string[] = []): ChatMessage {
  const id = lastId(
    run(
      "INSERT INTO chat_messages (user_id, role, content, opportunity_ids, profile_updates, created_at) VALUES (?,?,?,?,?,?)",
      userId,
      role,
      content,
      JSON.stringify(opportunityIds),
      JSON.stringify(profileUpdates),
      iso(),
    ),
  );
  return toMessage(get("SELECT * FROM chat_messages WHERE id = ?", id)!);
}
export const clearMessages = (userId: string) => run("DELETE FROM chat_messages WHERE user_id = ?", userId);

/* ───────────── feedback on suggestions ───────────── */

export const listFeedback = (userId: string): Feedback[] =>
  all("SELECT * FROM feedback WHERE user_id = ? ORDER BY created_at", userId).map((r) => ({ opportunityId: r.opportunity_id, good: !!r.good, reasons: json(r.reasons, []) }));
export const saveFeedbackFor = (userId: string, f: Feedback) =>
  void run("INSERT OR REPLACE INTO feedback (user_id, opportunity_id, good, reasons, created_at) VALUES (?,?,?,?,?)", userId, f.opportunityId, f.good ? 1 : 0, JSON.stringify(f.reasons), iso());
export const clearFeedback = (userId: string) => void run("DELETE FROM feedback WHERE user_id = ?", userId);

/** Replace the steps still open with the mentor's own; finished ones are history and stay. */
export function mentorSteps(userId: string, appId: number, steps: { title: string; how: string }[]): ApplicationRecord | null {
  if (!getApplication(userId, appId)) return null;
  tx(() => {
    run("DELETE FROM app_tasks WHERE application_id = ? AND done = 0", appId);
    for (const s of steps) run("INSERT INTO app_tasks (application_id, title, how, kind, ai) VALUES (?,?,?,'prep',1)", appId, s.title, s.how);
  });
  return getApplication(userId, appId);
}
