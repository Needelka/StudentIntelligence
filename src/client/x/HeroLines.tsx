import { useEffect, useRef, useState } from "react";

/**
 * The dashed curves of the first screen. They are drawn to the real position of the video window,
 * so every line starts at the edge of the page and plugs into the window's top, at any screen size.
 */
export function HeroLines({ target }: { target: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const [box, setBox] = useState<{ w: number; left: number; top: number } | null>(null);
  useEffect(() => {
    const host = svg.current?.parentElement;
    const win = host?.querySelector<HTMLElement>(target);
    if (!host || !win) return;
    // offset* ignores zoom and entrance transforms, which getBoundingClientRect does not
    const measure = () => setBox({ w: host.clientWidth, left: win.offsetLeft, top: win.offsetTop });
    const watch = new ResizeObserver(measure);
    watch.observe(host);
    watch.observe(win);
    for (const child of host.children) watch.observe(child);
    measure();
    return () => watch.disconnect();
  }, [target]);

  const lines = box && box.left > 70 ? [0.05, 0.2, 0.33, 0.5] : [];
  return (
    <svg ref={svg} className="hr-lines" width={box?.w ?? 0} height={(box?.top ?? 0) + 8} aria-hidden>
      {box &&
        ["", `translate(${box.w} 0) scale(-1 1)`].map((mirror) => (
          <g key={mirror} transform={mirror}>
            {lines.map((from, n) => {
              const x = box.left + 110 - n * 28;
              const d = `M0 ${y}C${x * 0.55} ${y + box.top * 0.2} ${x} ${y + box.top * 0.36} ${x} ${box.top}`;
              const y = box.top * from;
              return (
                <g key={from}>
                  <path d={d} />
                  {n === 0 && (
                    <circle r="7" className={mirror ? "hr-ball gold" : "hr-ball"}>
                      <animateMotion path={d} dur="4.5s" repeatCount="indefinite" calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines="0.45 0 0.55 1" />
                      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.08;0.9;1" dur="4.5s" repeatCount="indefinite" />
                    </circle>
                  )}
                </g>
              );
            })}
          </g>
        ))}
    </svg>
  );
}
