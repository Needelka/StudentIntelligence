import { createContext, useEffect, useState } from "react";
import { HeroLines } from "./HeroLines";

/** True once the loading screen of the current page has started to leave. */
export const Booted = createContext(false);

/**
 * Loading screen, a full opaque screen in the style of the first page: black, the dashed lines, blue glow.
 * The mark turns gently to the left, to the right and back to the centre, then the name appears.
 * `ms` is the length of the whole sequence. Remount it (new key) to play it again.
 */
export function Boot({ ready, ms, onDone }: { ready: boolean; ms: number; onDone: () => void }) {
  const [minDone, setMinDone] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setMinDone(true), ms * 0.84);
    return () => clearTimeout(id);
  }, [ms]);

  useEffect(() => {
    if (!minDone || !ready) return;
    setLeaving(true);
    onDone();
    const id = setTimeout(() => setGone(true), 450);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minDone, ready]);

  if (gone) return null;
  return (
    <div className={"bx" + (leaving ? " out" : "")} style={{ ["--t" as string]: `${ms}ms` }} role="status" aria-label="Loading">
      <HeroLines />
      <div className="bx-mid" aria-hidden>
        <div className="bx-flip">
          <img src="/logo-mark.png" alt="" />
        </div>
        <p className="bx-name">
          Student<i>Rise</i>
        </p>
        <div className="bx-bar">
          <i />
        </div>
      </div>
    </div>
  );
}

/** The same sequence everywhere; it plays faster on a page change than on a full load. */
export function PageBoot({ page, ready, onDone }: { page: string; ready: boolean; onDone?: (page: string) => void }) {
  const [first] = useState(page);
  const [changed, setChanged] = useState(false);
  if (page !== first && !changed) setChanged(true);
  return <Boot key={page} ready={ready} ms={changed ? 1300 : 2100} onDone={() => onDone?.(page)} />;
}
