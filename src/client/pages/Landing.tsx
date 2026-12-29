import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { LangSwitch } from "../components/LangSwitch";
import { BrandMark } from "../components/ui";
import { useI18n } from "../i18n";
import { cx } from "../lib";

const EVENTS = ["NASA Space Apps", "FIRST LEGO League", "Math Olympiad (IMO)"];
/** scroll ranges of the four scenes */
const SCENES = [
  [-1, 0.14],
  [0.2, 0.4],
  [0.5, 0.7],
  [0.8, 2],
] as const;

export function Landing() {
  const { t, lang } = useI18n();
  const story = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pinEls = useRef<(HTMLElement | null)[]>([]);
  const [scene, setScene] = useState(0);
  const [flat, setFlat] = useState(false);
  const [past, setPast] = useState(false);

  useEffect(() => {
    let api: { setProgress(p: number): void; dispose(): void } | null = null;
    let dead = false;
    const progress = () => {
      const el = story.current;
      if (!el) return 0;
      const r = el.getBoundingClientRect();
      return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
    };
    const onScroll = () => {
      const p = progress();
      api?.setProgress(p);
      const i = SCENES.findIndex(([a, b]) => p >= a && p <= b);
      setScene(i);
      setPast((story.current?.getBoundingClientRect().bottom ?? 1e4) < 70);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    // the 3D code is loaded after the headline is already on screen
    import("../landing/scene")
      .then(({ createScene }) => {
        if (dead || !canvas.current) return;
        const pins = [0, 1, 2].map((i) => ({ el: pinEls.current[i]!, island: i, from: 0.54, to: 0.72 })).concat([0, 2, 4].map((island, i) => ({ el: pinEls.current[i + 3]!, island, from: 0.84, to: 2 })));
        api = createScene(canvas.current, pins, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
        onScroll();
      })
      .catch(() => setFlat(true)); // no WebGL: the texts stand on their own
    return () => {
      dead = true;
      window.removeEventListener("scroll", onScroll);
      api?.dispose();
    };
  }, [lang]);

  const start = (
    <Link to="/signup" className="l3-btn">
      {t("z.cta")}
    </Link>
  );

  return (
    <div className="l3">
      <header className={cx("l3-nav", past && "l3-solid")}>
        <Link to="/" className="l3-brand" aria-label="StudentRise">
          <BrandMark />
          <span>StudentRise</span>
        </Link>
        <div>
          <LangSwitch />
          <Link to="/signin" className="l3-in">
            {t("z.nav.login")}
          </Link>
          <Link to="/signup" className="l3-btn sm">
            {t("l3.go")}
          </Link>
        </div>
      </header>

      <main>
        <section className={cx("l3-story", flat && "flat")} ref={story}>
          <div className="l3-stage">
            <canvas ref={canvas} aria-hidden />

            <div className={cx("l3-scene", "l3-hero", scene === 0 && "on")}>
              <h1>{t("l3.h1")}</h1>
              <div>
                <p>{t("l3.sub")}</p>
                {start}
              </div>
              <span className="l3-hint" aria-hidden>
                {t("l3.scroll")} ↓
              </span>
            </div>
            <div className={cx("l3-scene", "l3-mid", scene === 1 && "on")}>
              <h2>{t("l3.s2")}</h2>
              <p>{t("l3.s2p")}</p>
            </div>
            <div className={cx("l3-scene", "l3-top", scene === 2 && "on")}>
              <h2>{t("l3.s3")}</h2>
              <p>{t("l3.s3p")}</p>
            </div>
            <div className={cx("l3-scene", "l3-top", scene === 3 && "on")}>
              <h2>{t("l3.s4")}</h2>
              {start}
            </div>

            {!flat && (
              <div className="l3-pins">
                {EVENTS.map((name, i) => (
                  <span key={name} ref={(el) => void (pinEls.current[i] = el)}>
                    <b>{name}</b>
                    <small>{t("l3.example")}</small>
                  </span>
                ))}
                {[1, 2, 3].map((n) => (
                  <span key={n} ref={(el) => void (pinEls.current[n + 2] = el)}>
                    <b>{t(`l3.step${n}`)}</b>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="l3-light">
          <h2>{t("l3.why")}</h2>
          <ul>
            {[1, 2, 3].map((n) => (
              <li key={n}>
                <b>{t(`l3.w${n}`)}</b>
                <p>{t(`l3.w${n}p`)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="l3-light l3-faq">
          <h2>{t("l3.faq")}</h2>
          <div>
            {(
              [
                ["z.f.q1", "z.f.a1"],
                ["l3.q2", "z.f.a2"],
                ["z.f.q7", "z.f.a7"],
              ] as const
            ).map(([q, a]) => (
              <details key={q}>
                <summary>{t(q)}</summary>
                <p>{t(a)}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="l3-fin">
          <h2>{t("l3.fin")}</h2>
          {start}
        </section>
      </main>
      <footer className="l3-foot">{t("z.foot.copy")}</footer>
    </div>
  );
}
