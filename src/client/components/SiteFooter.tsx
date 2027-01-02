import { Link, useLocation, useNavigate } from "react-router-dom";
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
    <footer className="z-foot rf">
      <nav aria-label={t("x.aria.foot")}>
        <a href="#how" onClick={to("how")}>{t("z.nav.how")}</a>
        <a href="#features" onClick={to("features")}>{t("z.nav.feat")}</a>
        <a href="#faq" onClick={to("faq")}>{t("z.nav.faq")}</a>
        <Link to="/signin">{t("z.nav.login")}</Link>
        <Link to="/team">{w.team}</Link>
        <Link to="/privacy">{t("x.privacy")}</Link>
      </nav>
      <p className="rf-word" aria-hidden>Student<span>Rise</span></p>
      <small>{t("z.foot.copy")}</small>
    </footer>
  );
}
