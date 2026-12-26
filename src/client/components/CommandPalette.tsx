import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { OpportunityListItem } from "../../shared/schema";
import { useI18n } from "../i18n";
import { get } from "../lib";

interface Item {
  id: string;
  group: string;
  label: string;
  hint?: string;
  run: () => void;
}

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [opps, setOpps] = useState<OpportunityListItem[]>([]);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    ref.current?.focus();
    get<{ items: OpportunityListItem[] }>("/opportunities?status=all")
      .then((r) => setOpps(r.items))
      .catch(() => {});
  }, []);

  const go = (to: string) => () => {
    onClose();
    nav(to);
  };

  const items = useMemo<Item[]>(() => {
    const pages: Item[] = [
      ["/", "nav.overview"],
      ["/advisor", "nav.advisor"],
      ["/opportunities", "nav.opportunities"],
      ["/essays", "nav.essays"],
      ["/growth", "nav.growth"],
      ["/plan", "nav.plan"],
      ["/profile", "nav.profile"],
      ["/roadmap", "nav.roadmap"],
    ].map(([to, key]) => ({ id: to, group: t("cmd.pages"), label: t(key), run: go(to) }));
    const actions: Item[] = [
      { id: "new-essay", group: t("cmd.actions"), label: t("cmd.newEssay"), run: go("/essays?new=1") },
    ];
    const o: Item[] = opps.map(({ opportunity: x, eligibility }) => ({
      id: `o:${x.id}`,
      group: t("cmd.opps"),
      label: x.name,
      hint: t(`avail.${eligibility.availability}`),
      run: go(`/opportunities/${x.id}`),
    }));
    const needle = q.trim().toLowerCase();
    const all = [...pages, ...actions, ...o];
    return needle ? all.filter((i) => i.label.toLowerCase().includes(needle)) : all.slice(0, 12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, opps]);

  useEffect(() => setSel(0), [q]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSel((s) => Math.min(items.length - 1, s + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSel((s) => Math.max(0, s - 1));
      } else if (e.key === "Enter") {
        e.preventDefault();
        items[sel]?.run();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [items, sel, onClose]);

  let last = "";
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cmdk" role="dialog" aria-modal="true" aria-label={t("cmd.open")}>
        <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("cmd.placeholder")} aria-label={t("cmd.placeholder")} />
        <ul>
          {items.length === 0 && <li className="grouplabel">{t("cmd.none")}</li>}
          {items.map((it, i) => {
            const header = it.group !== last ? <li className="grouplabel">{it.group}</li> : null;
            last = it.group;
            return (
              <li key={it.id}>
                {header}
                <button className={i === sel ? "sel" : ""} onMouseEnter={() => setSel(i)} onClick={it.run}>
                  <span>{it.label}</span>
                  {it.hint && <span className="mono" style={{ opacity: 0.6 }}>{it.hint}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
