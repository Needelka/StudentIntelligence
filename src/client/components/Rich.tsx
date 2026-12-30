import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";

/**
 * Tiny, safe renderer for assistant text: paragraphs, - lists, 1. lists, **bold**,
 * and [[opp:id]] tokens (rendered as links to the verified record, never raw model text).
 * No HTML is ever interpreted.
 */
export function Rich({ text, names }: { text: string; names: Record<string, string> }) {
  const blocks = text.replace(/\r/g, "").split(/\n{2,}/);
  return (
    <div className="prose">
      {blocks.map((block, i) => {
        const lines = block.split("\n").filter((l) => l.trim());
        if (!lines.length) return null;
        if (lines.every((l) => /^\s*[-*•]\s+/.test(l))) {
          return (
            <ul key={i}>
              {lines.map((l, j) => (
                <li key={j}>{inline(l.replace(/^\s*[-*•]\s+/, ""), names)}</li>
              ))}
            </ul>
          );
        }
        if (lines.every((l) => /^\s*\d+[.)]\s+/.test(l))) {
          return (
            <ol key={i}>
              {lines.map((l, j) => (
                <li key={j}>{inline(l.replace(/^\s*\d+[.)]\s+/, ""), names)}</li>
              ))}
            </ol>
          );
        }
        return (
          <p key={i}>
            {lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(l.replace(/^#+\s*/, ""), names)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

function inline(s: string, names: Record<string, string>): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|\[\[opp:[a-z0-9-]+\]\])/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>;
    const m = part.match(/^\[\[opp:([a-z0-9-]+)\]\]$/);
    if (m) {
      const id = m[1];
      return (
        <Link key={i} className="oppref" to={`/opportunities/${id}`}>
          {names[id] ?? id} ↗
        </Link>
      );
    }
    return part;
  });
}
