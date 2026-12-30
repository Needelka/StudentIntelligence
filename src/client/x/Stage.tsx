import { useEffect, useRef } from "react";

/** A full-screen particle field. The particles fly into whatever `text` says. */
export function Stage({ text }: { text: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const word = useRef(text);
  const aim = useRef<() => void>(() => {});
  word.current = text;
  useEffect(() => aim.current(), [text]);
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext("2d");
    if (!cv || !g) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const P = Array.from({ length: 2600 }, (_, i) => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, vx: 0, vy: 0, tx: 0, ty: 0, c: ["#f1d27c", "#7d9bff", "#3d63e0", "#f5f7fc"][i % 4], r: Math.random() * 1.8 + 0.8, on: false }));
    let raf = 0;
    aim.current = () => {
      const w = (cv.width = cv.clientWidth);
      const h = (cv.height = cv.clientHeight);
      const off = document.createElement("canvas");
      off.width = w;
      off.height = h;
      const o = off.getContext("2d")!;
      const wide = w > 800;
      const size = Math.min(h * 0.62, (w * (wide ? 0.55 : 0.9)) / Math.max(1, word.current.length * (word.current[0] === "★" ? 1.1 : 0.62)));
      o.font = `800 ${size}px sans-serif`;
      o.textAlign = "center";
      o.textBaseline = "middle";
      o.fillText(word.current, w * (wide ? 0.68 : 0.5), h * (wide ? 0.48 : 0.26));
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
        g.fillRect(p.x, p.y, p.r * 1.6, p.r * 1.6);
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
