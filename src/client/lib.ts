import { useCallback, useEffect, useRef, useState } from "react";

/* ───────────── api ───────────── */

let apiLang: "en" | "ru" | "uz" = "en";
export const setApiLang = (l: "en" | "ru" | "uz") => {
  apiLang = l;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${url}`, {
      method,
      credentials: "same-origin",
      headers: { "content-type": "application/json", "x-lang": apiLang },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "network", "Cannot reach the server. Check your connection.");
  }
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  // the server no longer knows this browser: drop to the signed-out state instead of showing errors
  if (res.status === 401 && data?.error === "no_session") window.dispatchEvent(new Event("session-lost"));
  if (!res.ok) throw new ApiError(res.status, data?.error ?? "error", data?.message ?? `Request failed (${res.status})`);
  return data as T;
}
export const get = <T,>(url: string) => api<T>("GET", url);
export const post = <T,>(url: string, body?: unknown) => api<T>("POST", url, body ?? {});
export const put = <T,>(url: string, body?: unknown) => api<T>("PUT", url, body ?? {});
export const patch = <T,>(url: string, body?: unknown) => api<T>("PATCH", url, body ?? {});
export const del = <T,>(url: string) => api<T>("DELETE", url);

/* ───────────── hooks ───────────── */

const memo = new Map<string, unknown>();
export const forget = () => memo.clear();

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[], key?: string) {
  const [state, setState] = useState<{ data: T | null; error: ApiError | null; loading: boolean }>({
    data: key ? ((memo.get(`${apiLang}:${key}`) as T | undefined) ?? null) : null,
    error: null,
    loading: true,
  });
  const seq = useRef(0);
  const run = useCallback(() => {
    const my = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    fn().then(
      (data) => {
        if (seq.current !== my) return;
        if (key) memo.set(`${apiLang}:${key}`, data);
        setState({ data, error: null, loading: false });
      },
      (e) => seq.current === my && setState({ data: null, error: e instanceof ApiError ? e : new ApiError(0, "error", String(e?.message ?? e)), loading: false }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(run, [run]);
  return { ...state, reload: run, setData: (d: T) => setState((s) => ({ ...s, data: d })) };
}

export function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

export const todayIso = () => {
  const d = new Date(); // the student's own calendar day, not UTC
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Word count that works for Latin and Cyrillic text. */
export const wordCount = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

/** Word-level diff (LCS). Returns tokens tagged same/add/del. */
export function diffWords(a: string, b: string): { t: "same" | "add" | "del"; v: string }[] | null {
  const A = a.split(/(\s+)/).filter((x) => x.length);
  const B = b.split(/(\s+)/).filter((x) => x.length);
  if (A.length * B.length > 4_000_000) return null;
  const n = A.length;
  const m = B.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: { t: "same" | "add" | "del"; v: string }[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) {
      out.push({ t: "same", v: A[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ t: "del", v: A[i++] });
    else out.push({ t: "add", v: B[j++] });
  }
  while (i < n) out.push({ t: "del", v: A[i++] });
  while (j < m) out.push({ t: "add", v: B[j++] });
  return out;
}
