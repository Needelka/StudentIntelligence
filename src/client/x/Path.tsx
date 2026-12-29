import { Link } from "react-router-dom";
import { useI18n } from "../i18n";

const T = {
  ru: { h: "От пробела к заявке", ex: "Пример", chain: ["Ученик 10 класса", "STEM-программа", "Пробел: нет своего проекта", "Задачи на 4 недели"], prep: "Подготовка", apply: "Подача заявки", p: ["Найти пробелы: сверить навыки с требованиями", "Сделать небольшой проект", "Написать черновик эссе", "Доделать проект и эссе по отзывам"], a: ["Прочитать официальные правила", "Собрать документы", "Отправить за 2 дня до дедлайна"], d: "День", short: "До дедлайна меньше 30 дней, поэтому план сжат.", late: "Времени слишком мало для подготовки: готовься к следующему набору.", note: "Это примерный каркас. Свои задачи смотри в плане.", go: "Открыть мой план" },
  en: { h: "From gap to application", ex: "Example", chain: ["A 10th grader", "A STEM program", "Gap: no project of their own", "Tasks for 4 weeks"], prep: "Preparation", apply: "Application", p: ["Find gaps: compare your skills with the requirements", "Build a small project", "Draft the essay", "Finish project and essay using feedback"], a: ["Read the official rules", "Collect documents", "Submit 2 days before the deadline"], d: "Day", short: "Less than 30 days to the deadline, so the plan is compressed.", late: "Too little time to prepare: aim for the next intake.", note: "This is a sample outline. Your own tasks are in the plan.", go: "Open my plan" },
  uz: { h: "Kamchilikdan arizagacha", ex: "Misol", chain: ["10-sinf o‘quvchisi", "STEM dasturi", "Kamchilik: shaxsiy loyiha yo‘q", "4 haftalik vazifalar"], prep: "Tayyorgarlik", apply: "Ariza topshirish", p: ["Kamchiliklarni topish: ko‘nikmalarni talablar bilan solishtirish", "Kichik loyiha qilish", "Esse qoralamasini yozish", "Fikrlar asosida loyiha va esseni tugatish"], a: ["Rasmiy qoidalarni o‘qish", "Hujjatlarni yig‘ish", "Muddatdan 2 kun oldin yuborish"], d: "Kun", short: "Muddatgacha 30 kundan kam, shuning uchun reja qisqartirildi.", late: "Tayyorlanishga vaqt juda kam: keyingi qabulni mo‘ljalla.", note: "Bu namunaviy reja. O‘z vazifalaring rejada.", go: "Rejamni ochish" },
};

export function Chain() {
  const t = T[useI18n().lang];
  return (
    <section className="gp-chain" aria-label={t.h}>
      <h2>{t.h}</h2>
      <p>{t.ex}</p>
      <ol>{t.chain.map((c) => <li key={c}>{c}</li>)}</ol>
    </section>
  );
}

export function Path({ name, daysLeft }: { name?: string; daysLeft?: number | null }) {
  const t = T[useI18n().lang];
  const span = daysLeft != null && daysLeft < 30 ? daysLeft : 30;
  const at = (i: number) => `${t.d} ${Math.floor((i * span) / 4) + 1}–${Math.floor(((i + 1) * span) / 4)}`;
  return (
    <section className="gp-path">
      <h2>{t.h}{name ? `: ${name}` : ""}</h2>
      {span < 7 ? <p>{t.late}</p> : (
        <>
          {span < 30 && <p>{t.short}</p>}
          <div>
            <article>
              <h3>{t.prep}</h3>
              <ol>{t.p.map((x, i) => <li key={x}><b>{at(i)}</b> {x}</li>)}</ol>
            </article>
            <article>
              <h3>{t.apply}</h3>
              <ul>{t.a.map((x) => <li key={x}>{x}</li>)}</ul>
            </article>
          </div>
        </>
      )}
      <p>{t.note}</p>
      <Link to="/plan" className="x-btn">{t.go}</Link>
    </section>
  );
}
