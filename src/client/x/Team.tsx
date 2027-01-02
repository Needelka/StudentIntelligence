import { useEffect } from "react";
import { LandNav } from "../components/LandNav";
import { SiteFooter } from "../components/SiteFooter";
import { useI18n } from "../i18n";

/** Only people and roles the team has confirmed. First names only: members are school students. */
const MEMBERS = [{ name: { en: "Alisher", ru: "Алишер", uz: "Alisher" }, role: { en: "Team lead", ru: "Тимлид", uz: "Jamoa sardori" } }];

const W = {
  en: { h: "Team", sub: "Five of us, from Uzbekistan, building StudentRise." },
  ru: { h: "Команда", sub: "Нас пятеро из Узбекистана, мы делаем StudentRise." },
  uz: { h: "Jamoa", sub: "O‘zbekistondan besh kishimiz va StudentRise’ni yaratyapmiz." },
};

export function Team() {
  const { lang } = useI18n();
  useEffect(() => window.scrollTo(0, 0), []);
  return (
    <div className="zl tm">
      <LandNav links={false} />
      <main className="tm-main">
        <h1>{W[lang].h}</h1>
        <p>{W[lang].sub}</p>
        <ul>
          {MEMBERS.map((m) => (
            <li key={m.name.en}>
              <span aria-hidden>{m.name[lang][0]}</span>
              <b>{m.name[lang]}</b>
              <small>{m.role[lang]}</small>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </div>
  );
}
