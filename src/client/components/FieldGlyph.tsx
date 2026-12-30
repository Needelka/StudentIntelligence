import type { Field } from "../../shared/schema";

/* One line drawing per field, on a 24px grid. */
const D: Record<Field, string> = {
  hackathon: "M13 3L5 14h6l-1 7 9-12h-6z",
  coding: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16",
  math: "M17 5H7l6 7-6 7h10",
  science: "M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M8 15h8",
  space: "M12 8a4 4 0 100 8 4 4 0 000-8zM3 16c-1.500-3 3-7 9-9s11-1 9 2-6 6-10 7",
  robotics: "M6 9h12v10H6zM12 9V5M12 4h.01M9.500 13h.01M14.500 13h.01M10 16h4M3 12v4M21 12v4",
  chess: "M8 20h9M9 20c0-4 4-5 4-8l-4 1-2-2 5-6V3l3 3c3 3 2 8 1 14",
  art: "M12 3a9 9 0 100 18c2 0 1-3 2-4s7 1 7-5a9 9 0 00-9-9zM7.500 11h.01M10 7h.01M15 7h.01",
  music: "M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z",
  film: "M4 8h16v12H4zM4 8l2-4 14 1-1 3M9 4l2 4M14 4.500l2 3.500M10 12l5 2-5 3z",
  writing: "M4 20l1-5L16 4l4 4L9 19zM13 7l4 4",
  debate: "M3 4h12v9H8l-4 3v-3H3zM18 9h3v8h-1v3l-4-3h-5v-2",
  business: "M4 20h16M6 20v-6M11 20V9M16 20v-9M5 9l5-4 4 3 6-5M16 3h4v4",
  environment: "M5 19C4 9 11 4 20 4c0 10-6 15-13 14M5 20c3-6 7-9 11-11",
  social: "M12 20S4 15 4 9a4 4 0 018-1 4 4 0 018 1c0 6-8 11-8 11z",
  languages: "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  study: "M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6",
};

export function FieldGlyph({ field, size = 24 }: { field: Field; size?: number }) {
  return (
    <svg className="sr-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={size > 40 ? 0.9 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={D[field]} />
    </svg>
  );
}
