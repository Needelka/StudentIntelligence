import { useEffect, useRef } from "react";

/** A full-screen particle field. The particles fly into whatever `text` says. */
export function Stage({ text, extra = 0 }: { text: string; extra?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const word = useRef(text);
  const aim = useRef<() => void>(() => {});
  word.current = text;
  const more = useRef(extra);
  more.current = extra;
  useEffect(() => aim.current(), [text, extra]);
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext("2d");
    if (!cv || !g) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const P = Array.from({ length: 2300 }, (_, i) => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, vx: 0, vy: 0, tx: 0, ty: 0, c: ["#e8ebff", "#5579dd", "#5579dd", "#262a9e", "#f5f7fc", "#6f7dff"][i % 6], r: Math.random() * 1.8 + 0.8, on: false }));
    let raf = 0;
    aim.current = () => {
      const w = (cv.width = cv.clientWidth);
      const h = (cv.height = cv.clientHeight);
      const off = document.createElement("canvas");
      off.width = w;
      off.height = h;
      const o = off.getContext("2d")!;
      const wide = w > 800;
      const size = Math.min(h * (wide ? 0.6 : 0.2), (w * (wide ? 0.44 : 0.6)) / Math.max(1, word.current.length * (word.current[0] === "★" ? 1.1 : 0.62)));
      o.font = `800 ${size}px sans-serif`;
      o.textAlign = "center";
      o.textBaseline = "middle";
      if (wide || word.current[0] !== "★") {
        const cx = w * (wide ? 0.75 : 0.5), cy = h * (wide ? 0.5 : 0.18), u = h * (wide ? 0.6 : 0.24) / 100;
        const kind = word.current;
        if (kind[0] !== "@") o.fillText(kind, cx, cy);
        else {
          const poly = (p: number[]) => { o.beginPath(); for (let i = 0; i < p.length; i += 2) o.lineTo(cx + p[i]! * u, cy + p[i + 1]! * u); o.fill(); };
          o.beginPath(); o.arc(cx, cy - 38 * u, 11 * u, 0, 7); o.fill();
          if (kind === "@f") { poly([-11, -24, 11, -24, 26, 22, -26, 22]); poly([-13, 24, -3, 24, -3, 50, -13, 50]); poly([3, 24, 13, 24, 13, 50, 3, 50]); poly([-14, -44, -5, -50, -13, -20, -20, -22]); poly([14, -44, 5, -50, 13, -20, 20, -22]); }
          else if (kind === "@m") { poly([-20, -24, 20, -24, 14, 14, -14, 14]); poly([-14, 16, -2, 16, -2, 50, -14, 50]); poly([2, 16, 14, 16, 14, 50, 2, 50]); }
          else { poly([-15, -24, 15, -24, 18, 20, -18, 20]); poly([-13, 22, -2, 22, -2, 50, -13, 50]); poly([2, 22, 13, 22, 13, 50, 2, 50]); }
        }
      }
      const data = o.getImageData(0, 0, w, h).data;
      const pts: [number, number][] = [];
      for (let y = 0; y < h; y += 5) for (let x = 0; x < w; x += 5) if (data[(y * w + x) * 4 + 3] > 128) pts.push([x, y]);
      pts.sort(() => Math.random() - 0.5);
      P.forEach((p, i) => {
        p.on = i < pts.length * 1.3 && i < 2200;
        const t = p.on ? pts[i % pts.length] : [Math.random() * w, Math.random() * h];
        [p.tx, p.ty] = t;
        if (still) [p.x, p.y] = t;
      });
    };
    const draw = (now: number) => {
      g.clearRect(0, 0, cv.width, cv.height);
      for (const p of P) {
        const drift = still ? 0 : Math.sin(now / 700 + p.ty) * (p.on ? 1.5 : 12);
        p.vx = (p.vx + (p.tx + drift - p.x) * 0.012) * 0.86;
        p.vy = (p.vy + (p.ty - p.y) * 0.012) * 0.86;
        p.x += p.vx;
        p.y += p.vy;
        g.globalAlpha = p.on ? 1 : 0.35;
        g.fillStyle = p.c;
        g.beginPath();
        g.arc(p.x, p.y, p.on ? p.r : p.r * 0.5, 0, 6.283);
        g.fill();
      }
      const w = cv.width, h = cv.height, wide = w > 800;
      for (let n = 0; n < (wide ? more.current : 0); n++) {
        const x = w * (wide ? 0.6 + (n % 5) * 0.075 : 0.1 + (n % 5) * 0.2);
        const y = h * (wide ? 0.28 - Math.sin((n % 5) * 0.78) * 0.07 - Math.floor(n / 5) * 0.08 : 0.07 + Math.floor(n / 5) * 0.04);
        const k = Math.max(11, Math.min(w, h * 1.6) / 52) * (still ? 1 : 0.85 + 0.15 * Math.sin(now / 350 + n * 2));
        g.globalAlpha = 1;
        for (let a = -k * 2; a <= k * 2; a += 4) for (let b = -k * 2; b <= k * 2; b += 4) {
          const ang = (Math.atan2(a, -b) + 6.283) % 1.2566;
          const edge = (k * 2 * 0.382 * Math.sin(0.9425)) / Math.sin(0.9425 + Math.abs(ang - 0.6283 < 0 ? 0.6283 - ang : ang - 0.6283) * 0 + (ang < 0.6283 ? 0.6283 - ang : ang - 0.6283));
          const tip = Math.abs(ang - 0.6283) / 0.6283;
          if (Math.hypot(a, b) > Math.max(edge * 0.6, k * 2 * (0.4 + 0.6 * tip * tip))) continue;
          g.fillStyle = ["#e8ebff", "#5579dd", "#5579dd"][Math.floor(Math.abs(a / 4 + (b / 4) * 2)) % 3]!;
          g.beginPath();
          g.arc(x + a, y + b, 1.6, 0, 6.283);
          g.fill();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    aim.current();
    raf = requestAnimationFrame(draw);
    const re = () => aim.current();
    addEventListener("resize", re);
    return () => (cancelAnimationFrame(raf), removeEventListener("resize", re));
  }, []);
  return <canvas ref={ref} className="f-stage" aria-hidden />;
}
