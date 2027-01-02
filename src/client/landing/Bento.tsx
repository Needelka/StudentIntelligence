import { useI18n } from "../i18n";

const W = {
  en: { h: "Three steps,", b: "nothing extra", c: [["One profile", "Age, grade, country, interests."], ["Published rules", "Checked against your profile."], ["A plan", "Small steps with dates."]] },
  ru: { h: "Три шага,", b: "ничего лишнего", c: [["Один профиль", "Возраст, класс, страна, интересы."], ["Официальные правила", "Сверяются с твоим профилем."], ["План", "Маленькие шаги с датами."]] },
  uz: { h: "Uch qadam,", b: "ortiqchasi yo\u2018q", c: [["Bitta profil", "Yosh, sinf, davlat, qiziqishlar."], ["Rasmiy qoidalar", "Profilingga solishtiriladi."], ["Reja", "Sanali kichik qadamlar."]] },
};

/* flat drawings in the brand colours: a person, a checked page, a rising path */
const ART = [
  <><circle cx="100" cy="46" r="24" /><path d="M58 112c4-30 22-40 42-40s38 10 42 40" /></>,
  <><rect x="58" y="14" width="84" height="100" rx="10" /><path d="M72 42l8 8 14-15M104 44h24M72 70l8 8 14-15M104 72h24M72 98h56" /></>,
  <><path d="M30 110h40V82h40V54h40V26h20" /><circle className="sun" cx="170" cy="26" r="9" /></>,
];

export function Bento() {
  const { lang } = useI18n();
  const w = W[lang];
  return (
    <section className="z-sec s3" id="features">
      <div className="z-wrap">
        <h2>{w.h} <b>{w.b}</b></h2>
        <div>
          {w.c.map(([title, text], n) => (
            <article key={title}>
              <svg viewBox="0 0 200 128" aria-hidden>{ART[n]}</svg>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
