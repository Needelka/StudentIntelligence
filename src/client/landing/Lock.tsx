import { useEffect, useRef, useState } from "react";
import { countryName } from "../../shared/labels";
import type { LockCheck, OpportunityListItem } from "../../shared/schema";
import { get, useAsync } from "../lib";
import { useI18n } from "../i18n";
import { tashkent } from "../x/tashkent";
import type { LockScene } from "./lockScene";

const GRADES = [5, 6, 7, 8, 9, 10, 11, 12];
const AGES = [11, 12, 13, 14, 15, 16, 17, 18];
const COUNTRIES = ["UZ", "KZ", "KG", "TJ", "TM", "AZ", "TR", "IN", "CN", "KR", "GB", "US"];

/** Turn the rings to your grade, age and country; the server answers with the same rules engine the app uses. */
export function Lock({ records }: { records: OpportunityListItem[] }) {
  const { t, lang, date } = useI18n();
  const [pos, setPos] = useState([5, 5, 0]); // grade 10, age 16, Uzbekistan
  const [cols, setCols] = useState([{ left: 6, width: 20 }, { left: 30, width: 20 }, { left: 54, width: 40 }]);
  const [flat, setFlat] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<LockScene | null>(null);
  const posRef = useRef(pos);
  posRef.current = pos;
  const q = `grade=${GRADES[pos[0]]}&age=${AGES[pos[1]]}&country=${COUNTRIES[pos[2]]}`;
  const res = useAsync(() => get<LockCheck>(`/check?${q}`), [q]);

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
  const d = res.data;
  // what can be applied to today is counted apart from what has already closed
  const open = (rows: LockCheck["passList"]) => rows.filter((r) => !r.closed);
  const shut = d ? [...d.passList, ...d.unclearList, ...d.lockedList].filter((r) => r.closed) : [];
  // who publishes the records: one link per organisation, straight to its official page
  const sources = records.flatMap((r) => (r.opportunity.officialUrl ? [{ id: r.opportunity.id, name: r.opportunity.organization.split(",")[0], url: r.opportunity.officialUrl }] : []));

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
      <div className={"lk-out" + (res.loading ? " busy" : "")} aria-live="polite">
        {res.error ? (
          <button className="lk-retry" onClick={res.reload}>
            {t("z.lk.err")}
          </button>
        ) : d ? (
          <>
            <p className="lk-n">
              <b>{open(d.passList).length}</b> {t("z.lk.pass", { n: d.total - shut.length })}
            </p>
            <p className="lk-scope">{t("z.lk.scope", { n: d.total })}</p>
            {Math.abs(AGES[pos[1]]! - GRADES[pos[0]]! - 6) > 2 && <p className="lk-odd">{t("z.lk.odd", { age: AGES[pos[1]]!, grade: GRADES[pos[0]]! })}</p>}
            {([["z.lk.yes", open(d.passList)], ["z.lk.maybe", open(d.unclearList)], ["z.lk.no", open(d.lockedList)], ["avail.closed", shut]] as const).map(
              ([k, rows], n) =>
                !!rows.length && (
                  <details key={k} className="lk-list" open={n === 0}>
                    <summary>
                      {t(k)} <em>{rows.length}</em>
                    </summary>
                    <ul>
                      {rows.map((r) => (
                        <li key={r.id}>
                          <a href={r.url} target="_blank" rel="noreferrer">
                            {r.name}
                          </a>
                          <time>{r.closed ? t("avail.closed") : r.deadline ? (tashkent(r.deadline, lang) ?? date(r.deadline.slice(0, 10), { day: "numeric", month: "short", year: "numeric" })) : t("sr.datesOnSite")}</time>
                          {(n === 1 || n === 2) && r.why && <small>{r.why}</small>}
                        </li>
                      ))}
                    </ul>
                  </details>
                ),
            )}
          </>
        ) : (
          <p className="lk-more">{t("z.lk.wait")}</p>
        )}
      </div>
      {sources.length > 0 && (
        <div className="lk-db">
          <p>{t("z.lk.db")}</p>
          <ul>
            {sources.map((x) => (
              <li key={x.id}>
                <a href={x.url} target="_blank" rel="noreferrer">
                  {x.name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
