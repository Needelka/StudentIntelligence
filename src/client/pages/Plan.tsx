import { useState } from "react";
import { Link } from "react-router-dom";
import type { ApplicationRecord, OpportunityListItem } from "../../shared/schema";
import { ConfirmModal, ErrorNote, Icon, LoadingBlock, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, del, get, useAsync } from "../lib";
import { EvLogo, T } from "../x/ev";

const L = {
  en: { h: "My plan", none: "No events chosen yet", pick: "Choose an event", done: "All done" },
  ru: { h: "Мой план", none: "Ты ещё не выбрал событие", pick: "Выбрать событие", done: "Всё сделано" },
  uz: { h: "Rejam", none: "Hali tadbir tanlanmagan", pick: "Tadbir tanlash", done: "Hammasi bajarildi" },
};

export function Plan() {
  const { lang, t } = useI18n();
  const toast = useToast();
  const apps = useAsync(() => get<{ applications: ApplicationRecord[] }>("/applications"), []);
  const opps = useAsync(() => get<{ items: OpportunityListItem[] }>("/opportunities?status=all"), []);
  const [drop, setDrop] = useState<number | null>(null);
  const l = L[lang];
  const failed = apps.error ?? opps.error;
  if (failed) return <ErrorNote error={failed} retry={() => (apps.reload(), opps.reload())} />;
  if (!apps.data || !opps.data) return <LoadingBlock rows={4} />;
  const list = apps.data.applications;

  return (
    <div className="d-page">
      <h1>{l.h}</h1>
      {!list.length && (
        <div className="d-empty">
          <p>{l.none}</p>
          <Link className="d-btn main" to="/">{l.pick}</Link>
        </div>
      )}
      <ul className="d-list">
        {list.map((a) => {
          const item = opps.data!.items.find((i) => i.opportunity.id === a.opportunityId);
          if (!item) return null;
          const done = a.tasks.filter((k) => k.done).length;
          const next = a.tasks.find((k) => !k.done);
          return (
            <li key={a.id}>
              <EvLogo item={item} />
              <Link className="d-name" to={`/steps/${a.opportunityId}`}>
                <b>{item.opportunity.name}</b>
                <span>{next?.title ?? l.done}</span>
              </Link>
              <span className="d-meter"><i style={{ width: `${a.tasks.length ? (done / a.tasks.length) * 100 : 0}%` }} /></span>
              <span className="d-left">{done}/{a.tasks.length}</span>
              <button type="button" className="d-star" aria-label={t("common.delete")} onClick={() => setDrop(a.id)}><Icon name="trash" size={16} /></button>
              <Link className="d-btn main" to={`/steps/${a.opportunityId}`}>{T[lang].more}</Link>
            </li>
          );
        })}
      </ul>
      {drop != null && (
        <ConfirmModal
          title={t("pl.remove.t")}
          body={t("pl.remove.b")}
          confirmLabel={t("common.delete")}
          danger
          onConfirm={async () => {
            try {
              await del(`/applications/${drop}`);
              apps.reload();
            } catch (e) {
              toast((e as ApiError).message, true);
            }
            setDrop(null);
          }}
          onCancel={() => setDrop(null)}
        />
      )}
    </div>
  );
}
