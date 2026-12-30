import { Section } from "../components/ui";
import { useI18n } from "../i18n";

export function Roadmap() {
  const { t } = useI18n();
  const items = ["ue", "uz", "mobile", "orgs"] as const;
  return (
    <div className="page">
      <div className="page-head">
        <p className="eyebrow">{t("nav.roadmap")}</p>
        <h1 className="h1">{t("rm.h")}</h1>
        <p className="lede">{t("rm.lede")}</p>
      </div>
      <Section label={t("rm.next")}>
        <ol className="lines">
          {items.map((k, i) => (
            <li key={k} style={{ padding: "22px 0" }}>
              <span className="tick" aria-hidden />
              <span>
                <span className="serif" style={{ fontSize: 24, lineHeight: 1.2, display: "block" }}>
                  {t(`rm.${k}.t`)}
                </span>
                <span className="muted" style={{ display: "block", marginTop: 6, maxWidth: "62ch" }}>
                  {t(`rm.${k}.b`)}
                </span>
                <span className="mono muted small" style={{ display: "block", marginTop: 8 }}>
                  {t(k === "ue" ? "rm.status.notbuilt" : "rm.status.planned")}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </Section>
    </div>
  );
}
