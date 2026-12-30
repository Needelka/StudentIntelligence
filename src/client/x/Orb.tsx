import { useEffect, useRef } from "react";

/** A soft smoke ring that trails the cursor. */
export function Orb() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext("2d");
    if (!cv || !g || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const m = { x: innerWidth * 0.6, y: innerHeight * 0.45 };
    const at = { ...m };
    const P = Array.from({ length: 2400 }, () => ({ a: Math.random() * Math.PI * 2, d: 1 - Math.random() ** 2.5 * 0.55, s: Math.random() * 1.6 + 0.4 }));
    const move = (e: PointerEvent) => ((m.x = e.clientX), (m.y = e.clientY));
    addEventListener("pointermove", move);
    let raf = 0;
    const draw = (now: number) => {
      if (cv.width !== innerWidth || cv.height !== innerHeight) [cv.width, cv.height] = [innerWidth, innerHeight];
      const t = now / 1000;
      at.x += (m.x - at.x) * 0.06;
      at.y += (m.y - at.y) * 0.06;
      g.clearRect(0, 0, cv.width, cv.height);
      g.globalCompositeOperation = "lighter";
      const R = 170;
      const glow = g.createRadialGradient(at.x, at.y, R * 0.4, at.x, at.y, R * 1.5);
      glow.addColorStop(0, "rgba(61,99,224,0)");
      glow.addColorStop(0.55, "rgba(61,99,224,.22)");
      glow.addColorStop(1, "rgba(61,99,224,0)");
      g.fillStyle = glow;
      g.fillRect(at.x - R * 1.5, at.y - R * 1.5, R * 3, R * 3);
      g.fillStyle = "rgba(190,205,255,.45)";
      for (const p of P) {
        const a = p.a + t * 0.12;
        const wave = 1 + 0.11 * Math.sin(3 * a + t * 1.3) * Math.sin(2 * p.d * 6 + t) + 0.07 * Math.sin(5 * a - t * 1.7);
        const r = R * p.d * wave;
        g.fillRect(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r, p.s, p.s);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => (cancelAnimationFrame(raf), removeEventListener("pointermove", move));
  }, []);
  return <canvas ref={ref} aria-hidden style={{ position: "fixed", inset: 0, pointerEvents: "none", filter: "blur(.6px)", zIndex: 0 }} />;
}
