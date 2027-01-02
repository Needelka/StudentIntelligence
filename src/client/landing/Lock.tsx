import { useEffect, useRef, useState } from "react";
import { countryName } from "../../shared/labels";
import { useI18n } from "../i18n";
import type { LockScene } from "./lockScene";

const GRADES = [5, 6, 7, 8, 9, 10, 11, 12];
const AGES = [11, 12, 13, 14, 15, 16, 17, 18];
const COUNTRIES = ["UZ", "KZ", "KG", "TJ", "TM", "AZ", "TR", "IN", "CN", "KR", "GB", "US"];

/** Rings for grade, age and country. The matching programmes are shown inside an account. */
export function Lock() {
  const { t, lang } = useI18n();
  const [pos, setPos] = useState([5, 5, 0]); // grade 10, age 16, Uzbekistan
  const [cols, setCols] = useState([{ left: 6, width: 20 }, { left: 30, width: 20 }, { left: 54, width: 40 }]);
  const [flat, setFlat] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<LockScene | null>(null);
  const posRef = useRef(pos);
  posRef.current = pos;

  useEffect(() => {
    let dead = false;
    Promise.all([import("./lockScene"), document.fonts.ready])
      .then(([m]) => {
        if (dead || !canvas.current) return;
        scene.current = m.createLock(
          canvas.current,
          [
            { labels: GRADES.map(String), index: posRef.current[0], width: 1.9 },
            { labels: AGES.map(String), index: posRef.current[1], width: 1.9 },
            { labels: COUNTRIES.map((c) => countryName(c, lang)), index: posRef.current[2], width: 4.4 },
          ],
          {
            still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
            onPick: (n, i) => setPos((p) => p.map((v, k) => (k === n ? i : v))),
            onLayout: setCols,
          },
        );
      })
      .catch(() => setFlat(true)); // no WebGL: the three selects below still do the whole job
    return () => {
      dead = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [lang]);

  useEffect(() => pos.forEach((v, n) => scene.current?.set(n, v)), [pos]);

  const lists = [GRADES.map(String), AGES.map(String), COUNTRIES.map((c) => countryName(c, lang))];
  const names = [t("z.lk.grade"), t("z.lk.age"), t("z.lk.country")];

  return (
    <div className="lk">
      {!flat && <canvas ref={canvas} className="lk-c" aria-hidden />}
      <div className={"lk-keys" + (flat ? " flat" : "")}>
        {lists.map((list, n) => (
          <label key={n} style={flat ? undefined : { left: cols[n].left + "%", width: cols[n].width + "%" }}>
            <span>{names[n]}</span>
            <select value={pos[n]} onChange={(e) => setPos((p) => p.map((v, k) => (k === n ? Number(e.target.value) : v)))}>
              {list.map((v, i) => (
                <option key={v} value={i}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </div>
  );
}
