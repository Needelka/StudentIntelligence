import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { countryName, interestLabel } from "../../shared/labels";
import type { Achievement, Profile } from "../../shared/schema";
import { Avatar } from "../components/Avatar";
import { ConfirmModal, ErrorNote, LoadingBlock, useToast } from "../components/ui";
import { useI18n } from "../i18n";
import { ApiError, del, get, post, put, useAsync } from "../lib";
import { useSession } from "../session";
import "../styles/one.css";

const L = {
  en: { miss: "Missing", all: "Profile is complete", add: "Add", save: "Save", cancel: "Cancel", done: "Done so far", new: "Add achievement", title: "Title", org: "Organiser", date: "Date", edit: "Edit", out: "Log out", ask: "Log out of your account?", grade: "Grade", country: "Country", int: "Interests", ach: "Achievement", del: "Remove", kind: ["Project", "Olympiad", "Award", "Certificate"] },
  ru: { miss: "Не хватает", all: "Профиль заполнен", add: "Добавить", save: "Сохранить", cancel: "Отмена", done: "Что ты сделал", new: "Добавить достижение", title: "Название", org: "Организатор", date: "Дата", edit: "Редактировать", out: "Выйти", ask: "Точно выйти из аккаунта?", grade: "Класс", country: "Страна", int: "Интересы", ach: "Достижение", del: "Удалить", kind: ["Проект", "Олимпиада", "Награда", "Сертификат"] },
  uz: { miss: "Yetishmaydi", all: "Profil to‘liq", add: "Qo‘shish", save: "Saqlash", cancel: "Bekor qilish", done: "Nimalar qilding", new: "Yutuq qo‘shish", title: "Nomi", org: "Tashkilotchi", date: "Sana", edit: "Tahrirlash", out: "Chiqish", ask: "Hisobdan chiqasizmi?", grade: "Sinf", country: "Davlat", int: "Qiziqishlar", ach: "Yutuq", del: "O‘chirish", kind: ["Loyiha", "Olimpiada", "Mukofot", "Sertifikat"] },
};
const KINDS = ["project", "competition", "award", "certificate"] as const;

export function OneProfile() {
  const { lang, date } = useI18n();
  const l = L[lang];
  const { profile: p, setProfile, logout } = useSession();
  const toast = useToast();
  const nav = useNavigate();
  const list = useAsync(() => get<{ achievements: Achievement[] }>("/growth"), []);
  const [score, setScore] = useState<"ielts" | "sat" | null>(null);
  const [value, setValue] = useState("");
  const [form, setForm] = useState<{ kind: string; title: string; organization: string; date: string } | null>(null);
  const [out, setOut] = useState(false);
  if (!p) return null;
  if (list.error) return <ErrorNote error={list.error} retry={list.reload} />;
  if (!list.data) return <LoadingBlock rows={5} />;
  const got = list.data.achievements;
  const fail = (e: ApiError) => toast(e.message, true);
  const fresh = () => ({ kind: KINDS[0], title: "", organization: "", date: "" });
  const saveScore = () =>
    void put<{ profile: Profile }>("/profile", { [score!]: value ? Number(value.replace(",", ".")) : null }).then((r) => (setProfile(r.profile), setScore(null)), fail);
  const miss = [
    !p.ielts && { name: "IELTS", run: () => (setScore("ielts"), setValue("")) },
    !p.sat && { name: "SAT", run: () => (setScore("sat"), setValue("")) },
    !got.length && { name: l.ach, run: () => setForm(fresh()) },
    !p.grade && { name: l.grade, run: () => nav("/profile/edit") },
    !p.country && { name: l.country, run: () => nav("/profile/edit") },
    !p.interests.length && { name: l.int, run: () => nav("/profile/edit") },
  ].filter((x): x is { name: string; run: () => void } => !!x);

  return (
    <div className="op">
      <section className="op-miss">
        <h2>{miss.length ? l.miss : l.all}</h2>
        {miss.map((m) => (
          <button type="button" key={m.name} onClick={m.run}>+ {m.name}</button>
        ))}
      </section>
      <div className="op-cols">
        <section>
          <header>
            <span className="op-ava"><Avatar /></span>
            <h1>{p.displayName}</h1>
          </header>
          <dl>
            <div><dt>{l.grade}</dt><dd>{p.grade ?? "—"}</dd></div>
            <div><dt>{l.country}</dt><dd>{p.country ? countryName(p.country, lang) : "—"}</dd></div>
            {(["ielts", "sat"] as const).map((k) => (
              <div key={k}>
                <dt>{k.toUpperCase()}</dt>
                <dd>
                  {score === k ? (
                    <form onSubmit={(e) => (e.preventDefault(), saveScore())}>
                      <input autoFocus type="number" min={k === "ielts" ? 0 : 400} max={k === "ielts" ? 9 : 1600} step={k === "ielts" ? 0.5 : 10} value={value} onChange={(e) => setValue(e.target.value)} aria-label={k.toUpperCase()} />
                      <button type="submit">{l.save}</button>
                    </form>
                  ) : (
                    <button type="button" onClick={() => (setScore(k), setValue(String(p[k] ?? "")))}>{p[k] ?? `+ ${l.add}`}</button>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <ul className="op-tags">{p.interests.map((i) => <li key={i}>{interestLabel(i, lang)}</li>)}</ul>
          <footer>
            <Link to="/profile/edit">{l.edit}</Link>
            <button type="button" onClick={() => setOut(true)}>{l.out}</button>
          </footer>
        </section>
        <section>
          <h2>{l.done}</h2>
          <ul className="op-list">
            {got.map((a) => (
              <li key={a.id}>
                <b>{a.title}</b>
                <span>{[a.organization, a.date && date(a.date, { month: "short", year: "numeric" })].filter(Boolean).join(" · ")}</span>
                <button type="button" aria-label={l.del} onClick={() => void del(`/achievements/${a.id}`).then(list.reload, fail)}>×</button>
              </li>
            ))}
          </ul>
          {form ? (
            <form className="op-form" onSubmit={(e) => (e.preventDefault(), void post("/achievements", { ...form, date: form.date || null }).then(() => (setForm(null), list.reload()), fail))}>
              <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                {KINDS.map((k, n) => <option key={k} value={k}>{l.kind[n]}</option>)}
              </select>
              <input autoFocus required maxLength={120} placeholder={l.title} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <input maxLength={120} placeholder={l.org} value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} />
              <input type="date" aria-label={l.date} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              <button type="submit">{l.save}</button>
              <button type="button" onClick={() => setForm(null)}>{l.cancel}</button>
            </form>
          ) : (
            <button type="button" className="op-add" onClick={() => setForm(fresh())}>+ {l.new}</button>
          )}
        </section>
      </div>
      {out && <ConfirmModal title={l.out} body={l.ask} confirmLabel={l.out} onCancel={() => setOut(false)} onConfirm={() => void logout().then(() => (sessionStorage.removeItem("sr.langAsked"), nav("/")))} />}
    </div>
  );
}
