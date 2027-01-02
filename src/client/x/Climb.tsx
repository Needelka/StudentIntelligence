import type { KeyboardEvent } from "react";

/** The plan as a staircase: one block per step, the ball stands on the one to do now, the flag is the finish. */
export function Climb({ done, now, view, pick, label }: { done: boolean[]; now: number; view: number; pick: (n: number) => void; label: (n: number) => string }) {
  const n = done.length;
  const S = 46, D = 58, base = 16, rise = Math.min(17, 110 / n);
  const P = (i: number, j: number, k: number) => [(i - j) * 0.866, (i + j) * 0.5 - k] as const;
  const poly = (...pts: (readonly [number, number])[]) => pts.map((p) => p.join(",")).join(" ");
  const top = (k: number) => base + k * rise;
  const centre = (k: number) => P(D / 2, -(k + 0.5) * S, top(k));
  const xs = [P(0, -n * S, 0)[0], P(D, -n * S, 0)[0], P(0, 0, 0)[0], P(D, 0, 0)[0]];
  const minX = Math.min(...xs) - 8, maxX = Math.max(...xs) + 8;
  const minY = P(0, -n * S, top(n - 1))[1] - 64, maxY = P(D, 0, 0)[1] + 10;
  const key = (k: number) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") (e.preventDefault(), pick(k));
  };
  const ball = centre(Math.min(now, n - 1));
  const flag = centre(n - 1);
  return (
    <svg className="d-climb" viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} role="group">
      <defs>
        <radialGradient id="d-ball" cx="35%" cy="30%" r="70%">
          <stop offset="0" stopColor="#fff6d5" />
          <stop offset=".55" stopColor="#5579dd" />
          <stop offset="1" stopColor="#b9861a" />
        </radialGradient>
      </defs>
      {Array.from({ length: n }, (_, x) => n - 1 - x).map((k) => {
        const a = -k * S - 3, b = -(k + 1) * S + 3, h = top(k), c = centre(k);
        const state = done[k] ? "done" : k === now ? "now" : "later";
        return (
          <g key={k} className={`blk ${state}${view === k ? " view" : ""}`} style={{ animationDelay: `${k * 70}ms` }} role="button" tabIndex={0} aria-label={label(k)} aria-current={view === k ? "step" : undefined} onClick={() => pick(k)} onKeyDown={key(k)}>
            <polygon className="l" points={poly(P(0, a, h), P(D, a, h), P(D, a, 0), P(0, a, 0))} />
            <polygon className="r" points={poly(P(D, a, h), P(D, b, h), P(D, b, 0), P(D, a, 0))} />
            <polygon className="t" points={poly(P(0, a, h), P(D, a, h), P(D, b, h), P(0, b, h))} />
            <text x={c[0]} y={c[1] + 4}>{done[k] ? "✓" : k + 1}</text>
          </g>
        );
      })}
      <g className="flag" transform={`translate(${flag[0] + 14} ${flag[1] - 4})`}>
        <path d="M0 0V-44" />
        <path className="cloth" d="M1 -44C10 -48 16 -38 27 -42V-28C16 -24 10 -34 1 -30Z" />
      </g>
      <g className="ball" style={{ transform: `translate(${ball[0]}px, ${ball[1] - 14}px)` }} aria-hidden>
        <ellipse cy="13" rx="9" ry="3.500" />
        <circle r="11" fill="url(#d-ball)" />
      </g>
    </svg>
  );
}
