/** The flowing dashed lines of the first screen; the loading screen uses them too. */
export function HeroLines() {
  const left = ["M10 0 C 90 120, 215 190, 230 520", "M-40 90 C 60 210, 180 250, 200 520", "M-50 210 C 40 300, 160 330, 170 520"];
  return (
    <svg className="hx-lines" viewBox="0 0 1240 520" preserveAspectRatio="none" aria-hidden>
      <g stroke="#5b8dff">
        {left.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g stroke="#5b8dff" transform="translate(1240 0) scale(-1 1)">
        {left.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}
