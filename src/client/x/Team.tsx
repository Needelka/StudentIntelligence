import { useEffect } from "react";
import { LandNav } from "../components/LandNav";
import { SiteFooter } from "../components/SiteFooter";
import { useI18n } from "../i18n";

/** Only people and roles the team has confirmed. */
const MEMBERS = [
  { name: { en: "Arslonov Alisher", ru: "Арслонов Алишер", uz: "Arslonov Alisher" }, role: "CEO", photo:"/avatars/Soul.webp" },
  { name: { en: "Umar Kuchkarov", ru: "Умар Кучкаров", uz: "Umar Kuchkarov" }, role: "Co-Founder", photo:"/avatars/Без названия (5).jpg" },
  { name: { en: "Bobur Sherzodov", ru: "Бобур Шерзодов", uz: "Bobur Sherzodov" }, role: "CTO", photo: "/avatars/Uolter.webp" },
];

const W = {
  en: { h: "Team", sub: "We are building StudentRise in Uzbekistan." },
  ru: { h: "Команда", sub: "Мы делаем StudentRise в Узбекистане." },
  uz: { h: "Jamoa", sub: "StudentRise’ni O‘zbekistonda yaratyapmiz." },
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
              <span aria-hidden>{m.name[lang].split(" ").map((p) => p[0]).join("")}</span>
              <b>{m.name[lang]}</b>
              <small>{m.role}</small>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </div>
  );
}
