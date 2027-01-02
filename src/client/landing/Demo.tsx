import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BrandMark } from "../components/ui";
import { useI18n } from "../i18n";

const DUR = [6000, 9000, 6000]; // 21 s
const START = [0, 6000, 15000];
const TOTAL = 21000;
const TIMES = [
  [250, 1100, 2200, 3000, 4100, 5200],
  [200, 1000, 3400, 4100, 5000, 6300, 7600],
  [250, 1100, 1900, 3000, 3700, 5000],
];
/** where the cursor goes at each step; "" = no cursor on screen */
const TARGETS = [
  ["", "grade", "", "", "save", ""],
  ["", "", "", "vd", "", "", ""],
  ["", "", "add", "", "chk0", ""],
];
/** which region is lit at each step; "" = whole window (used while scrolling) */
const FOCUS = [
  ["hdr", "fgrade", "fcountry", "fint", "fsave", "hdr"],
  ["lst", "", "hit", "hit", "crit", "verdict", "src"],
  ["next", "add", "add", "plan", "task", "plan"],
];
const CLICKS = [new Set([1, 4]), new Set([3]), new Set([2, 4])];
const CLICK_LAG = 720; // the cursor needs this long to arrive before its click lands
const moved = (s: number, i: number) => i === 0 || TARGETS[s][i] !== TARGETS[s][i - 1];
/** two human flicks down the list, with a short pause between them */
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const part = (t: number, a: number, b: number) => ease(Math.min(1, Math.max(0, (t - a) / (b - a))));
const scrollAt = (ms: number) => 0.55 * part(ms, 1200, 2050) + 0.45 * part(ms, 2300, 3150);
const TABS = ["t1", "t2", "t4"] as const;
const CAPS = [1, 2, 4];
const SIDE = ["u.home", "u.advice", "sr.allTab", "db.grow", "sr.mine"];
const SIDE_ON = [0, 2, 4];

/** A 21 second scripted tour of the real UI: three stages of 7 s, a moving cursor, a timeline underneath. */
export function Demo() {
  const { t } = useI18n();
  const [stage, setStage] = useState(0);
  const [k, setK] = useState(-1); // visual state: a click has landed
  const [kc, setKc] = useState(-1); // cursor and focus: where we are heading
  const [pulse, setPulse] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const win = useRef<HTMLDivElement>(null);
  const cur = useRef<HTMLDivElement>(null);
  const foc = useRef<HTMLDivElement>(null);
  const ptr = useRef<HTMLSpanElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const list_ = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLElement>(null);
  const hand = useRef({ x: 40, y: 40, tx: -1, ty: -1, raf: 0, step: "" });
  const bars = useRef<(HTMLElement | null)[]>([]);
  const clock = useRef(0);
  const vis = useRef(false);
  const reduced = useRef(typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const st = useRef({ stage: 0, k: -1, ks: -1 });

  const sync = useCallback(() => {
    const total = clock.current % TOTAL;
    const s = total >= START[2] ? 2 : total >= START[1] ? 1 : 0;
    const local = total - START[s];
    let kk = -1;
    let ks = -1;
    TIMES[s].forEach((at, i) => {
      if (local >= at) kk = i;
      if (local >= at + (CLICKS[s].has(i) && moved(s, i) ? CLICK_LAG : 0)) ks = i;
    });
    if (reduced.current) kk = ks = TIMES[s].length - 1;
    bars.current.forEach((b, i) => b?.style.setProperty("--f", String(i < s ? 1 : i === s ? (reduced.current ? 0 : local / DUR[s]) : 0)));
    const v = view.current;
    const l = list_.current;
    if (s === 1 && v && l) {
      const p = reduced.current ? 1 : scrollAt(local);
      const room = Math.max(0, l.offsetHeight - v.clientHeight);
      l.style.transform = `translate3d(0, ${(-room * p).toFixed(1)}px, 0)`;
      if (thumb.current) thumb.current.style.top = `${(p * 62).toFixed(2)}%`;
    }
    const stageChanged = s !== st.current.stage;
    if (stageChanged) {
      st.current.stage = s;
      setStage(s);
    }
    if (kk !== st.current.k || stageChanged) {
      st.current.k = kk;
      setKc(kk);
    }
    if (ks !== st.current.ks || stageChanged) {
      if (ks !== st.current.ks && ks >= 0 && CLICKS[s].has(ks)) setPulse((p) => p + 1);
      st.current.ks = ks;
      setK(ks);
    }
  }, []);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => (vis.current = e.isIntersecting), { threshold: 0.35 });
    if (root.current) io.observe(root.current);
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min(now - last, 100) : 0;
      last = now;
      if (!vis.current || reduced.current || document.hidden) return;
      clock.current += dt;
      sync();
    };
    sync();
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [sync]);

  const go = (i: number) => {
    clock.current = START[i];
    st.current = { stage: -1, k: -2, ks: -2 };
    sync();
  };

  // light the focus region and move the cursor to the target of the current step
  const place = useCallback(() => {
    const w = win.current;
    if (!w) return;
    // the frame and the cursor live inside .dm-body, so measure from it (not from the window, which has a title bar)
    const body = w.querySelector<HTMLElement>(".dm-body") ?? w;
    const wr = body.getBoundingClientRect();
    const z = body.offsetWidth ? wr.width / body.offsetWidth : 1; // the landing is zoomed; rects are in screen px
    const f = foc.current;
    const fname = st.current.k >= 0 ? FOCUS[st.current.stage]?.[st.current.k] : null;
    const fel = fname ? w.querySelector<HTMLElement>(`[data-f="${fname}"]`) : null;
    if (f) {
      if (fel) {
        const r = fel.getBoundingClientRect();
        const pad = 7;
        f.style.width = `${Math.round(r.width / z + pad * 2)}px`;
        f.style.height = `${Math.round(r.height / z + pad * 2)}px`;
        f.style.transform = `translate(${Math.round((r.left - wr.left) / z - pad)}px, ${Math.round((r.top - wr.top) / z - pad)}px)`;
        f.classList.add("on");
      } else f.classList.remove("on");
    }
    const c = cur.current;
    const tname = st.current.k >= 0 ? TARGETS[st.current.stage]?.[st.current.k] : null;
    const tel = tname ? w.querySelector<HTMLElement>(`[data-t="${tname}"]`) : null;
    if (c && !tel) c.style.opacity = "0";
    if (c && tel && !reduced.current) {
      const r = tel.getBoundingClientRect();
      const x = (r.left - wr.left + Math.min(r.width * 0.55, 90 * z)) / z;
      const y = (r.top - wr.top + r.height * 0.6) / z;
      if (c.style.opacity !== "1") {
        // fade in close to the target instead of flying across the window
        cancelAnimationFrame(hand.current.raf);
        Object.assign(hand.current, { x: x + 56, y: y + 44, tx: -1, ty: -1 });
        c.style.transform = `translate3d(${x + 56}px, ${y + 44}px, 0)`;
      }
      glide(x, y);
      c.style.opacity = "1";
      // once per step: grow on the way in, dip on the press, settle back
      const step = `${st.current.stage}:${st.current.k}`;
      if (step !== hand.current.step) {
        hand.current.step = step;
        const i = st.current.k;
        if (CLICKS[st.current.stage].has(i) && moved(st.current.stage, i)) press();
      }
    }
  }, []);

  /** A hand, not a CSS transition: slight arc, gentle start and stop, longer for longer trips. */
  const glide = (x: number, y: number) => {
    const h = hand.current;
    if (Math.abs(x - h.tx) < 1.5 && Math.abs(y - h.ty) < 1.5) return;
    cancelAnimationFrame(h.raf);
    h.tx = x;
    h.ty = y;
    const x0 = h.x;
    const y0 = h.y;
    const dist = Math.hypot(x - x0, y - y0);
    const dur = Math.min(680, 340 + dist * 0.8);
    const bend = Math.min(36, dist * 0.14) * (x >= x0 ? -1 : 1);
    const cx = (x0 + x) / 2 - ((y - y0) / (dist || 1)) * bend;
    const cy = (y0 + y) / 2 + ((x - x0) / (dist || 1)) * bend;
    let start = 0;
    const tick = (now: number) => {
      start ||= now;
      const t = Math.min(1, (now - start) / dur);
      const e = t * t * t * (t * (t * 6 - 15) + 10); // minimum jerk
      const u = 1 - e;
      h.x = u * u * x0 + 2 * u * e * cx + e * e * x;
      h.y = u * u * y0 + 2 * u * e * cy + e * e * y;
      if (cur.current) cur.current.style.transform = `translate3d(${h.x.toFixed(2)}px, ${h.y.toFixed(2)}px, 0)`;
      if (t < 1) h.raf = requestAnimationFrame(tick);
    };
    h.raf = requestAnimationFrame(tick);
  };

  const press = () => {
    const total = CLICK_LAG + 520;
    const at = (ms: number, k: number) => ({ offset: ms / total, transform: `scale(${k})` });
    ptr.current?.animate(
      [at(0, 0.8), at(CLICK_LAG - 330, 0.8), at(CLICK_LAG - 70, 1), at(CLICK_LAG + 20, 0.86), at(CLICK_LAG + 150, 1), at(CLICK_LAG + 260, 1), at(total, 0.8)],
      { duration: total, easing: "linear" },
    );
  };

  useEffect(() => () => cancelAnimationFrame(hand.current.raf), []);

  useLayoutEffect(() => {
    place();
    // the drawer and rows are still sliding in when this runs: measure again once they settle
    const t1 = window.setTimeout(place, 640);
    window.addEventListener("resize", place);
    return () => {
      clearTimeout(t1);
      window.removeEventListener("resize", place);
    };
  }, [stage, k, kc, place]);

  const scrolling = stage === 1 && kc === 1;
  // kinds of opportunity, not real records: the tour shows how the screen works
  const list = [1, 2, 3, 1, 2, 3, 1, 2].map((kind, n) => ({ id: n, name: t(`z.g.kind${kind}`), sub: t(`z.g.by${kind}`) }));
  const pick = list[list.length - 1];
  const cap = t(`z.d.c${CAPS[stage]}`).split("|");


  return (
    <div className="dm" ref={root}>
      <h2 className="dm-cap" aria-live="off">
        {cap[0]}
        <b>{cap[1]}</b>
        {cap[2]}
      </h2>
      <div className="dm-win" ref={win}>
        <div className="dm-top">
          <i />
          <i />
          <i />
          <span>{t("z.d.win")}</span>
        </div>
        <div className="dm-app" aria-hidden>
          <p>
            <BrandMark />
            Student<em>Rise</em>
          </p>
          <u />
        </div>
        <div className={"dm-body" + (scrolling ? " scrolling" : "")} aria-hidden>
          <aside className="dm-side">
            {SIDE.map((x, i) => (
              <p key={x} className={SIDE_ON[stage] === i ? "on" : ""}>
                {t(x)}
              </p>
            ))}
          </aside>
          <section className="dm-main" key={stage}>
            {stage === 0 && (
              <div className="dm-card" data-t="hdr" data-f="hdr">
                <h3>{t("z.d.profile")}</h3>
                <div data-f="fgrade">
                  <p className="dm-l">{t("z.d.grade")}</p>
                  <div className="dm-row" data-t="grade">
                    {[8, 9, 10, 11].map((g) => (
                      <span key={g} className={"dm-chip" + (g === 10 && k >= 1 ? " on" : "")}>
                        {g}
                      </span>
                    ))}
                  </div>
                </div>
                <div data-f="fcountry">
                  <p className="dm-l">{t("z.d.country")}</p>
                  <div className="dm-input">{t("z.d.country.v")}</div>
                </div>
                <div data-f="fint">
                  <p className="dm-l">{t("z.d.int")}</p>
                  <div className="dm-row">
                    {[1, 2, 3, 4].map((n) => (
                      <span key={n} style={{ transitionDelay: `${(n - 1) * 0.35}s` }} className={"dm-chip" + (n <= 2 && k >= 3 ? " on" : "")}>
                        {t(`z.d.i${n}`)}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="dm-foot" data-f="fsave">
                  <span className="dm-btn" data-t="save">
                    {t("z.d.save")}
                  </span>
                  {k >= 4 && <em className="dm-ok">{t("z.d.saved")}</em>}
                </div>
              </div>
            )}
            {stage === 1 && (
              <>
                <div className={"dm-card dm-list" + (k >= 3 ? " dim" : "")} data-f="lst">
                  <h3>{t("z.d.opp2")}</h3>
                                    <div className="dm-view" ref={view}>
                    <div className="dm-scroll" ref={list_}>
                      {list.map((i, n) => {
                        const hit = n === list.length - 1;
                        return (
                          <div key={i.id} className={"dm-opp" + (hit && k >= 2 ? " hov" : "")} data-f={hit ? "hit" : undefined}>
                            <div>
                              <b>{i.name}</b>
                              <span>{i.sub}</span>
                            </div>
                            <u className={"dm-vd" + (hit && k >= 3 ? " act" : "")} data-t={hit ? "vd" : undefined}>
                              {t("z.d.vd")} →
                            </u>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <span className="dm-bar">
                    <i ref={thumb} />
                  </span>
                </div>
                {k >= 3 && (
                  <aside className="dm-drw" data-f="drw">
                    <header>
                      <div>
                        <b>{pick.name}</b>
                        <span>{pick.sub}</span>
                      </div>
                      <i aria-hidden>×</i>
                    </header>
                    <p className="dm-l">{t("z.d.fit")}</p>
                    <div data-f="crit" className="dm-critbox">
                      {([["z.d.age", "met"], ["z.d.grade", "met"], ["z.d.country", "unknown"]] as const).map(([key, v], n) => (
                        <div key={key} data-t={`c${n}`} className="dm-crit show rise" style={{ ["--n" as string]: n }}>
                          <span>{t(key)}</span>
                          <em className={"c-" + v}>{t(`crit.${v}`)}</em>
                        </div>
                      ))}
                    </div>
                    <div className="dm-verdict show rise" style={{ ["--n" as string]: 3 }} data-t="verdict" data-f="verdict">
                      {t("verdict.cannot_verify")}
                    </div>
                    <div className="dm-more rise" style={{ ["--n" as string]: 4 }} data-f="src">
                      <u data-t="src">{t("z.d.src")} ↗</u>
                      <small>{t("z.g.checked")}</small>
                    </div>
                  </aside>
                )}
              </>
            )}
            {stage === 2 && (
              <div className="dm-two">
                <div className="dm-card" data-t="next" data-f="next">
                  <h3>{pick.name}</h3>
                  <p className="dm-s">{pick.sub}</p>
                  <span className={"dm-btn" + (k >= 2 ? " done" : "")} data-t="add" data-f="add">
                    {k >= 2 ? t("z.d.added") : t("z.d.add")}
                  </span>
                </div>
                <div className="dm-card" data-f="plan">
                  <p className="dm-l">{t("z.d.plan")}</p>
                  {k >= 2 && (
                    <div className="dm-task in" data-f="task">
                      <i className={k >= 4 ? "on" : ""} data-t="chk0" />
                      <span className={k >= 4 ? "x" : ""}>
                        {t("z.d.task")}: {pick.name}
                      </span>
                    </div>
                  )}
                  <div className="dm-task">
                    <i />
                    <span>{t("z.d.tasks2")}</span>
                  </div>
                </div>
              </div>
            )}
          </section>
          <div className="dm-focus" ref={foc} aria-hidden />
          <div className="dm-cursor" ref={cur}>
            <span className="dm-ptr" ref={ptr}>
              <svg width="17" height="20" viewBox="0 0 24 28">
                <path d="M4.5 2.5v18.2l4.5-4.1 3.1 7.2 3.3-1.4-3.1-7.1 6.1-.4z" fill="#0a0d1f" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
              </svg>
            </span>
            <span key={pulse} className="dm-ripple" />
          </div>
        </div>
      </div>
      <div className="dm-tl" role="tablist" aria-label={t("z.d.nav")}>
        {TABS.map((x, i) => (
          <button key={x} role="tab" aria-selected={stage === i} className={stage === i ? "on" : ""} onClick={() => go(i)}>
            <span>{t(`z.d.${x}`)}</span>
            <i ref={(el) => { bars.current[i] = el; }} />
          </button>
        ))}
      </div>
    </div>
  );
}
