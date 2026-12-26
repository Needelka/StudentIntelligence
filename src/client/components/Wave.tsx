import { useEffect, useRef } from "react";

/* A ribbon of light made of small dots, drawn in the site's blue with a few amber sparks. */
export function Wave() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
    const dots = Array.from({ length: 11000 }, () => {
      const band = rnd() < 0.62 ? 0 : rnd() < 0.6 ? 1 : 2;
      return { u: rnd(), off: gauss() * [0.09, 0.05, 0.13][band]!, band, r: 0.6 + rnd() * rnd() * 2, a: 0.3 + rnd() * 0.7, amber: rnd() < 0.035, p: rnd() * 6.28 };
    });
    let w = 0;
    let h = 0;
    const size = () => {
      const d = Math.min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * d;
      canvas.height = h * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (const q of dots) {
        const u = (q.u + t * 0.000006 * (1 + q.band)) % 1;
        // rises from the lower left to the upper right, with a slow swell
        const y = 0.7 - 0.62 * u + Math.sin(u * 5.2 + q.band * 1.3 + t * 0.00022) * (0.075 - q.band * 0.012) + q.band * 0.045;
        const spread = q.off * (0.35 + Math.abs(Math.sin(u * 3.4 + q.band)) * 0.9);
        const glow = 1 - Math.min(1, Math.abs(q.off) * 7);
        const a = q.a * (0.35 + 0.65 * glow) * (0.8 + 0.2 * Math.sin(t * 0.0018 + q.p)) * Math.min(1, u * 6, (1 - u) * 6);
        ctx.fillStyle = q.amber ? `rgba(255,196,107,${a})` : glow > 0.62 ? `rgba(198,216,255,${a})` : `rgba(91,141,255,${a})`;
        ctx.fillRect(u * w, (y + spread) * h, q.r, q.r);
      }
      ctx.globalCompositeOperation = "source-over";
    };
    size();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const loop = (t: number) => {
      draw(t);
      raf = requestAnimationFrame(loop);
    };
    if (still) draw(0);
    else raf = requestAnimationFrame(loop);
    const ro = new ResizeObserver(() => {
      size();
      if (still) draw(0);
    });
    ro.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);
  return <canvas ref={ref} className="au-wave" aria-hidden />;
}
