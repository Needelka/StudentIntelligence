import { useEffect, useRef } from "react";

/** Cursor: a glowing dust trail, with lines to the points it passes. */
export function Orb() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext("2d");
    if (!cv || !g || matchMedia("(prefers-reduced-motion: reduce)").matches || matchMedia("(pointer: coarse)").matches) return;
    const nodes = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random() * 6 }));
    const dust: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
    const m = { x: -999, y: -999 };
    const at = { ...m };
    const move = (e: PointerEvent) => {
      if (m.x < 0) [at.x, at.y] = [e.clientX, e.clientY];
      [m.x, m.y] = [e.clientX, e.clientY];
    };
    addEventListener("pointermove", move);
    let raf = 0;
    const draw = (now: number) => {
      if (cv.width !== innerWidth || cv.height !== innerHeight) [cv.width, cv.height] = [innerWidth, innerHeight];
      const t = now / 1000;
      const speed = Math.hypot(m.x - at.x, m.y - at.y);
      at.x += (m.x - at.x) * 0.12;
      at.y += (m.y - at.y) * 0.12;
      for (let i = 0; i < Math.min(14, 3 + speed / 6); i++) {
        const a = Math.random() * 6.283, r = Math.random() * 26;
        dust.push({ x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r, vx: Math.cos(a) * 0.3, vy: Math.sin(a) * 0.3, life: 1 });
      }
      g.clearRect(0, 0, cv.width, cv.height);
      g.globalCompositeOperation = "lighter";
      for (const n of nodes) {
        const x = n.x * cv.width + Math.sin(t * 0.4 + n.s) * 14, y = n.y * cv.height + Math.cos(t * 0.3 + n.s) * 14;
        const near = Math.max(0, 1 - Math.hypot(x - at.x, y - at.y) / 220);
        g.fillStyle = `rgba(190,200,255,${0.12 + near * 0.8})`;
        g.fillRect(x, y, 2, 2);
        if (near > 0) {
          g.strokeStyle = `rgba(130,140,255,${near * 0.45})`;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(at.x, at.y);
          g.stroke();
        }
      }
      for (let i = dust.length - 1; i >= 0; i--) {
        const p = dust[i]!;
        p.vx += Math.sin(p.y / 40 + t * 2) * 0.05;
        p.vy += Math.cos(p.x / 40 + t * 2) * 0.05;
        p.x += p.vx *= 0.97;
        p.y += p.vy *= 0.97;
        if ((p.life -= 0.012) <= 0) {
          dust.splice(i, 1);
          continue;
        }
        g.fillStyle = `rgba(150,160,255,${p.life * 0.55})`;
        g.fillRect(p.x, p.y, 1.6, 1.6);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => (cancelAnimationFrame(raf), removeEventListener("pointermove", move));
  }, []);
  return <canvas ref={ref} aria-hidden style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 40 }} />;
}
