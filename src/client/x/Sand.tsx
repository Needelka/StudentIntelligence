import { useEffect, useRef } from "react";

type Grain = { x: number; y: number; vx: number; vy: number; life: number; c: string; s: number };
const COLORS = ["#5b6cff", "#7d8cff", "#a9b6ff", "#3d4bd6"];

/** Sand that pours out of the cursor as it moves, swirls, falls and fades. */
export function Sand() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext("2d");
    if (!cv || !g || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const grains: Grain[] = [];
    let last: { x: number; y: number } | null = null;
    const move = (e: PointerEvent) => {
      const x = e.clientX, y = e.clientY;
      const from = last ?? { x, y };
      const dx = x - from.x, dy = y - from.y;
      const n = Math.min(90, 8 + Math.hypot(dx, dy));
      for (let i = 0; i < n; i++) {
        const t = i / n, a = Math.random() * 6.283, r = Math.random() ** 2 * 34;
        grains.push({ x: from.x + dx * t + Math.cos(a) * r, y: from.y + dy * t + Math.sin(a) * r, vx: dx * 0.03 + Math.cos(a) * 0.6, vy: dy * 0.03 + Math.sin(a) * 0.6, life: 1, c: COLORS[(Math.random() * 4) | 0]!, s: Math.random() * 1.8 + 0.8 });
      }
      if (grains.length > 5000) grains.splice(0, grains.length - 5000);
      last = { x, y };
    };
    addEventListener("pointermove", move);
    let raf = 0;
    const draw = (now: number) => {
      const w = innerWidth, h = innerHeight;
      if (cv.width !== w || cv.height !== h) [cv.width, cv.height] = [w, h];
      g.clearRect(0, 0, w, h);
      for (let i = grains.length - 1; i >= 0; i--) {
        const p = grains[i]!;
        p.vx = (p.vx + Math.sin(p.y / 38 + now / 600) * 0.07) * 0.96;
        p.vy = (p.vy + Math.cos(p.x / 38 + now / 600) * 0.07 + 0.03) * 0.96;
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.008;
        if (p.life <= 0) {
          grains[i] = grains[grains.length - 1]!;
          grains.pop();
          continue;
        }
        g.globalAlpha = p.life;
        g.fillStyle = p.c;
        g.fillRect(p.x, p.y, p.s, p.s);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => (cancelAnimationFrame(raf), removeEventListener("pointermove", move));
  }, []);
  return <canvas ref={ref} className="d-sand" aria-hidden />;
}
