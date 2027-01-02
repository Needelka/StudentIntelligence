import { Link } from "react-router-dom";
import type { OpportunityListItem } from "../../shared/schema";
import { useI18n } from "../i18n";
import { get, useAsync } from "../lib";
import { tashkent } from "../x/tashkent";

const W = {
  en: {
    h1: "One profile.", h2: "Every deadline in view.", lead: "StudentRise checks the rules, keeps the source next to each date and breaks the work into steps. You send the application yourself.",
    m: "Programmes with real dates", mp: "Open right now, with the deadline in Tashkent time.",
    r: "Rules in plain sight", rp: "What the organiser asks for, before you start writing.", age: "Age", team: "Team", format: "Format", online: "Online",
    s: "Source on every date", sp: "The official page and the day it was checked.", checked: "Checked",
    u: "Ask Ustoz", up: "An AI mentor that answers from the programme database.", q: ["What should I do this week?", "Which deadline is closest?", "How do I find a team?"],
    p: "A plan, step by step", pp: "Tick off a step and see the next one.", steps: ["Register on the official site", "Read the rules", "Build the first version"],
  },
  ru: {
    h1: "Одна анкета.", h2: "Все сроки перед глазами.", lead: "StudentRise сверяет правила, держит источник рядом с каждой датой и делит работу на шаги. Заявку отправляешь ты.",
    m: "Программы с настоящими датами", mp: "Открыты сейчас, срок указан по Ташкенту.",
    r: "Правила сразу видно", rp: "Что просит организатор, ещё до того как ты начнёшь.", age: "Возраст", team: "Команда", format: "Формат", online: "Онлайн",
    s: "У каждой даты источник", sp: "Официальная страница и день проверки.", checked: "Проверено",
    u: "Спроси Ustoz", up: "ИИ-наставник, который отвечает по базе программ.", q: ["Что мне сделать на этой неделе?", "Какой срок ближе всего?", "Как найти команду?"],
    p: "План по шагам", pp: "Отметил шаг и видишь следующий.", steps: ["Зарегистрируйся на официальном сайте", "Прочитай правила", "Собери первую версию"],
  },
  uz: {
    h1: "Bitta anketa.", h2: "Barcha muddatlar ko‘z oldingizda.", lead: "StudentRise qoidalarni solishtiradi, har bir sana yonida manbani saqlaydi va ishni qadamlarga bo‘ladi. Arizani siz yuborasiz.",
    m: "Haqiqiy sanali dasturlar", mp: "Hozir ochiq, muddat Toshkent vaqtida.",
    r: "Qoidalar ko‘rinib turadi", rp: "Tashkilotchi nima so‘rashini boshlashdan oldin bilasiz.", age: "Yosh", team: "Jamoa", format: "Shakl", online: "Onlayn",
    s: "Har bir sanada manba", sp: "Rasmiy sahifa va tekshirilgan kun.", checked: "Tekshirilgan",
    u: "Ustozdan so‘rang", up: "Dasturlar bazasiga tayanib javob beradigan AI ustoz.", q: ["Bu hafta nima qilishim kerak?", "Eng yaqin muddat qaysi?", "Jamoani qanday topaman?"],
    p: "Qadamma-qadam reja", pp: "Qadamni belgilang, keyingisi chiqadi.", steps: ["Rasmiy saytda ro‘yxatdan o‘ting", "Qoidalarni o‘qing", "Birinchi versiyani yig‘ing"],
  },
};
const PICK = ["cosmo-hacks-2026", "diamond-challenge-2027", "technovation-girls-2027", "nasa-space-apps-2026"];

/** What the product does, shown with records from the database rather than drawings. */
export function Bento() {
  const { t, lang, date } = useI18n();
  const w = W[lang];
  const res = useAsync(() => get<{ items: OpportunityListItem[] }>("/opportunities"), [lang]);
  const items = res.data?.items ?? [];
  const rows = PICK.flatMap((id) => items.filter((i) => i.opportunity.id === id)).slice(0, 3)
    .sort((a, b) => (a.opportunity.cycle.deadline ?? "9").localeCompare(b.opportunity.cycle.deadline ?? "9"));
  const one = items.find((i) => i.opportunity.id === PICK[0])?.opportunity;
  const age = one?.eligibility.age;
  const team = one?.team;
  const host = one?.sources[0] ? new URL(one.sources[0].url).hostname.replace(/^www\./, "") : "";
  const wait = res.loading ? <li className="bt-wait">…</li> : null;
  return (
    <section className="z-sec bt" id="features">
      <div className="z-wrap">
        <div className="bt-head">
          <h2>
            {w.h1} <b>{w.h2}</b>
          </h2>
          <p>{w.lead}</p>
        </div>
        <div className="bt-grid">
          
          <article className="bt-c">
            <h3>{w.r}</h3>
            <p>{w.rp}</p>
            <dl className="bt-ui">
              <dt>{w.r}</dt>
              <div><span>{w.age}</span><em>✓</em></div>
              <div><span>{w.team}</span><em>✓</em></div>
              <div><span>{w.format}</span><em>✓</em></div>
            </dl>
          </article>
          <article className="bt-c">
            <h3>{w.s}</h3>
            <p>{w.sp}</p>
            <svg className="bt-ui bt-art" viewBox="0 0 320 150" aria-hidden>
              <rect x="20" y="14" width="210" height="122" rx="14" className="win" />
              <circle cx="40" cy="32" r="4" className="dot" /><circle cx="54" cy="32" r="4" className="dot" />
              <path d="M40 62h130M40 84h160M40 106h96" className="text" />
              <circle cx="236" cy="104" r="34" className="seal" />
              <path d="M221 104l11 11 20-22" className="tick" />
            </svg>
          </article>
          <article className="bt-c navy">
            <h3>{w.u}</h3>
            <p>{w.up}</p>
            <ul className="bt-ask">
              {w.q.map((q) => (
                <li key={q}>
                  <Link to="/signup">{q}</Link>
                </li>
              ))}
            </ul>
          </article>
          <article className="bt-c">
            <h3>{w.p}</h3>
            <p>{w.pp}</p>
            <ol className="bt-ui">
              {w.steps.map((s, i) => (
                <li key={s} className={i === 0 ? "done" : i === 1 ? "now" : ""}>
                  <i />
                  {s}
                </li>
              ))}
            </ol>
          </article>
        </div>
      </div>
    </section>
  );
}
