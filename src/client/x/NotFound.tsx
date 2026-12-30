import { useEffect } from "react";
import { Link } from "react-router-dom";
import { BrandMark } from "../components/ui";
import { useI18n } from "../i18n";

export function NotFound() {
  const { t } = useI18n();
  useEffect(() => {
    document.title = `${t("x.nf.h")} — StudentRise`;
  }, [t]);
  return (
    <main className="x-doc x-nf">
      <Link to="/" className="x-doc-brand">
        <BrandMark />
        StudentRise
      </Link>
      <h1>404</h1>
      <p>{t("x.nf.h")}</p>
      <Link to="/" className="x-doc-btn">
        {t("x.nf.home")}
      </Link>
    </main>
  );
}
