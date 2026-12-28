/** The dashed curves of the first screen, carried into the app. */
export function Lines() {
  return (
    <svg className="x-lines" viewBox="0 0 1920 780" preserveAspectRatio="none" aria-hidden>
      {["", "translate(1920 0) scale(-1 1)"].map((mirror) => (
        <g key={mirror} transform={mirror}>
          <path d="M0 50C190 230 386 420 386 790" />
          <path d="M0 165C170 300 378 455 377 790" />
          <path d="M0 255C140 355 372 515 370 790" />
        </g>
      ))}
    </svg>
  );
}
