import { Link, useLocation, useNavigate } from "react-router-dom";
import { BrandMark } from "./ui";
import { goTo } from "./LandNav";
import { useI18n } from "../i18n";

const W = {
  en: { about: "Programmes and hackathons for middle and high school students.", product: "Product", project: "Project", team: "Team", account: "Account", made: "Made in Uzbekistan" },
  ru: { about: "Программы и хакатоны для учеников средней и старшей школы.", product: "Продукт", project: "Проект", team: "Команда", account: "Аккаунт", made: "Сделано в Узбекистане" },
  uz: { about: "O‘rta va yuqori sinf o‘quvchilari uchun dasturlar va xakatonlar.", product: "Mahsulot", project: "Loyiha", team: "Jamoa", account: "Akkaunt", made: "O‘zbekistonda yaratilgan" },
};

/** Links in columns, a hairline, the copyright, then the name across the page. */
export function SiteFooter() {
  const { t, lang } = useI18n();
  const w = W[lang];
  const nav = useNavigate();
  const here = useLocation().pathname;
  // section links work from any page: go home first, then scroll
  const to = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    if (here === "/") return goTo(id);
    nav("/");
    setTimeout(() => goTo(id), 400);
  };
  return (
    <footer className="z-foot ft">
      <div className="ft-top">
        <div className="ft-brand">
          <Link to="/" aria-label="StudentRise">
            <BrandMark />
            <span>
              Student<i>Rise</i>
            </span>
          </Link>
          <p>{w.about}</p>
        </div>
        <nav className="ft-cols" aria-label={t("x.aria.foot")}>
          <div>
            <b>{w.product}</b>
            <a href="#how" onClick={to("how")}>{t("z.nav.how")}</a>
            <a href="#features" onClick={to("features")}>{t("z.nav.feat")}</a>
            <a href="#faq" onClick={to("faq")}>{t("z.nav.faq")}</a>
          </div>
          <div>
            <b>{w.project}</b>
            <Link to="/team">{w.team}</Link>
            <Link to="/privacy">{t("x.privacy")}</Link>
          </div>
          <div>
            <b>{w.account}</b>
            <Link to="/signin">{t("z.nav.login")}</Link>
            <Link to="/signup">{t("z.nav.start")}</Link>
          </div>
        </nav>
      </div>
      <div className="ft-copy">
        <span>{t("z.foot.copy")}</span>
        <span>{w.made}</span>
      </div>
      <p className="ft-word" aria-hidden>
        {t("z.foot.s")}
        <span>{t("z.foot.i")}</span>
      </p>
    </footer>
  );
}
