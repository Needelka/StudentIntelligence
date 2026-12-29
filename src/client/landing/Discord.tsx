import { useEffect, useMemo, useState } from "react";
import { useI18n } from "../i18n";
import { useSeen } from "./hooks";

function Face({ src, cls = "dc-av" }: { src: string; cls?: string }) {
  return <img src={src} alt="" className={cls} aria-hidden draggable={false} />;
}
const PEOPLE = {
  Venkey: { src: "/avatars/aigerim.jpg" },
  Nate: { src: "/avatars/timur.jpg" },
  Jm: { src: "/avatars/dilnoza.jpg" },
} as const;
type Who = keyof typeof PEOPLE;
type Chan = "wins" | "essay-feedback" | "hackathons" | "roadmap-review";

type Step = { ch: Chan; who: Who; text: string; mention?: Who; time: string };
const T = (ch: Chan, who: Who, text: string, time: string, mention?: Who): Step => ({ ch, who, text, time, mention });
const STEPS: Step[] = [
  T("essay-feedback", "Venkey", "Hey @Nate can you please check my essay and let me know what I should change next?", "11/17/26, 6:28 PM"),
  T("essay-feedback", "Nate", "for sure.", "11/17/26, 8:17 PM"),
  T("essay-feedback", "Nate", "readers won't study every line. they scan", "11/17/26, 8:17 PM"),
  T("essay-feedback", "Nate", "put your real moment in the FIRST sentence", "11/17/26, 8:18 PM"),
  T("essay-feedback", "Nate", "next is your story. follow this format:\nI built (what) because (why), and it changed (what) | one proof", "11/17/26, 8:19 PM"),
  T("essay-feedback", "Nate", "what's your topic?", "11/17/26, 8:19 PM"),
  T("roadmap-review", "Jm", "Hey @Venkey can you look at my plan? deadline is close and idk what to do first", "11/18/26, 4:02 PM"),
  T("roadmap-review", "Venkey", "yep, looked.", "11/18/26, 4:40 PM"),
  T("roadmap-review", "Venkey", "don't start with the essay. check you can apply first", "11/18/26, 4:40 PM"),
  T("roadmap-review", "Venkey", "then in this order:\n1. documents\n2. recommendation\n3. essay draft", "11/18/26, 4:41 PM"),
  T("roadmap-review", "Venkey", "what's the date?", "11/18/26, 4:41 PM"),
  T("hackathons", "Nate", "@Jm our pitch is tomorrow. can you check the first slide?", "11/20/26, 9:10 PM"),
  T("hackathons", "Jm", "send it", "11/20/26, 9:14 PM"),
  T("hackathons", "Jm", "ok too much text. judges give you a few seconds", "11/20/26, 9:19 PM"),
  T("hackathons", "Jm", "one line:\nWe help (who) do (what) without (pain)", "11/20/26, 9:19 PM"),
  T("hackathons", "Jm", "who's it for?", "11/20/26, 9:20 PM"),
];
const TEXT: Record<"ru" | "uz", string[]> = {
  ru: [
    "@Nate привет, можешь посмотреть моё эссе и сказать, что поменять дальше?",
    "конечно.",
    "читают не каждую строчку. пробегают глазами",
    "поставь настоящий момент в ПЕРВОЕ предложение",
    "дальше твоя история. формат такой:\nЯ сделал (что), потому что (зачем), и это изменило (что) | одно доказательство",
    "какая у тебя тема?",
    "@Venkey посмотришь мой план? дедлайн близко, не знаю, с чего начать",
    "да, посмотрел.",
    "не начинай с эссе. сначала проверь, можно ли тебе подавать",
    "потом по порядку:\n1. документы\n2. рекомендация\n3. черновик эссе",
    "какая дата?",
    "@Jm у нас завтра питч. глянешь первый слайд?",
    "кидай",
    "так, слишком много текста. у судей на тебя пара секунд",
    "одна строка:\nМы помогаем (кому) делать (что) без (боли)",
    "для кого это?",
  ],
  uz: [
    "@Nate salom, essemni ko‘rib, endi nimani o‘zgartirishni aytasanmi?",
    "albatta.",
    "har bir qatorni o‘qishmaydi. ko‘z yugurtirishadi",
    "haqiqiy lahzangni BIRINCHI gapga qo‘y",
    "keyin sening hikoyang. shunday yoz:\nMen (nima) yasadim, chunki (nega), bu (nimani) o‘zgartirdi | bitta dalil",
    "mavzuing nima?",
    "@Venkey rejamni ko‘rib berasanmi? muddat yaqin, nimadan boshlashni bilmayapman",
    "ha, ko‘rdim.",
    "essedan boshlama. avval topshira olishingni tekshir",
    "keyin shu tartibda:\n1. hujjatlar\n2. tavsiyanoma\n3. esse qoralamasi",
    "sanasi qachon?",
    "@Jm ertaga pitchimiz. birinchi slaydni ko‘rib ber",
    "yubor",
    "matn juda ko‘p. hakamlarda bir necha soniya bor",
    "bitta qator:\nBiz (kimga) (nima) qilishda (qiyinchiliksiz) yordam beramiz",
    "kim uchun?",
  ],
};
const typeMs = (t: string) => Math.min(1500, 450 + t.length * 38); // typing time grows with the message
const HOLD_MS = 650; // pause after a message appears
const END_MS = 4200; // pause before the loop restarts

const GROUPS: { title: string; chans: { id: string; label: string; kind: "hash" | "dm" }[] }[] = [
  { title: "Start here", chans: [{ id: "announcements", label: "announcements", kind: "hash" }, { id: "wins", label: "wins", kind: "hash" }] },
  {
    title: "General",
    chans: [
      { id: "general", label: "general", kind: "hash" },
      { id: "resources", label: "resources", kind: "hash" },
      { id: "hackathons", label: "hackathons", kind: "hash" },
    ],
  },
  {
    title: "Feedback",
    chans: [
      { id: "essay-feedback", label: "essay-feedback", kind: "hash" },
      { id: "roadmap-review", label: "roadmap-review", kind: "hash" },
    ],
  },
  {
    title: "Student convos",
    chans: [
      { id: "dm-venkey", label: "venkey", kind: "dm" },
      { id: "dm-nate", label: "nate", kind: "dm" },
    ],
  },
];

const Hash = () => (
  <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden className="dc-i">
    <path d="M6.2 2 5.4 14M10.6 2l-.8 12M2.6 5.8h11M2.2 10.2h11" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);
const Dm = () => (
  <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden className="dc-i">
    <path d="M5.6 2 4.8 11M9.8 2 9 11M2 5.2h8.4M1.6 8.4H10" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    <rect x="9.2" y="9" width="5.6" height="4.6" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

/** The community window: a looping, scripted chat. Starts when scrolled into view. */
export function Discord() {
  const { lang } = useI18n();
  const steps = useMemo(() => (lang === "en" ? STEPS : STEPS.map((x, i) => ({ ...x, text: TEXT[lang][i] }))), [lang]);
  const [ref, seen] = useSeen<HTMLDivElement>(0.25);
  const [n, setN] = useState(0); // messages shown
  const [typing, setTyping] = useState<Who | null>(null);
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (!seen || reduced) return;
    let dead = false;
    const timers: number[] = [];
    const wait = (ms: number) => new Promise<void>((r) => timers.push(window.setTimeout(r, ms)));
    (async () => {
      await wait(500);
      while (!dead) {
        setN(0);
        for (let i = 0; i < steps.length && !dead; i++) {
          setTyping(steps[i].who);
          await wait(typeMs(steps[i].text));
          if (dead) return;
          setTyping(null);
          setN(i + 1);
          await wait(HOLD_MS);
        }
        await wait(END_MS);
      }
    })();
    return () => {
      dead = true;
      timers.forEach(clearTimeout);
    };
  }, [seen, reduced, steps]);

  const shown = reduced ? 2 : n;
  const ch: Chan = typing && !reduced ? steps[Math.min(n, steps.length - 1)].ch : steps[Math.max(0, shown - 1)].ch;
  const msgs = steps.slice(0, shown).filter((s) => s.ch === ch);

  return (
    <div className={"dc" + (seen ? " play" : "")} ref={ref} role="img" aria-label="StudentRise community chat: students give each other feedback on essays, hackathon teams and roadmaps">
      <div className="dc-top">
        <i />
        <i />
        <i />
        <span>
          <img src="/logo-mark.png" alt="" /> StudentRise Community
        </span>
      </div>
      <div className="dc-body">
        <aside className="dc-side">
          <p className="dc-srv">
            StudentRise Community <em>⌄</em>
          </p>
          <p className="dc-nav">
            <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden className="dc-i">
              <path d="M2 8 8 2.4 14 8v5.6h-3.8V9.6H5.8v4H2z" fill="currentColor" />
            </svg>
            Server Hub <b className="dc-new">NEW</b>
          </p>
          <p className="dc-nav">
            <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden className="dc-i">
              <rect x="2" y="3" width="12" height="3.4" rx="0.8" fill="currentColor" />
              <rect x="2" y="8.2" width="12" height="3.4" rx="0.8" fill="currentColor" opacity=".7" />
            </svg>
            Events
          </p>
          <div className="dc-sep" />
          {GROUPS.map((g) => (
            <div key={g.title}>
              <p className="dc-cat">
                {g.title} <em>⌄</em>
              </p>
              {g.chans.map((c) => (
                <p key={c.id} className={"dc-ch" + (c.id === ch ? " on" : "")}>
                  {c.kind === "hash" ? <Hash /> : <Dm />}
                  {c.label}
                </p>
              ))}
            </div>
          ))}
          <div className="dc-me">
            <Face {...PEOPLE.Jm} />
            <span>
              Jm
              <small>Online</small>
            </span>
          </div>
        </aside>
        <div className="dc-main">
          <div className="dc-head">
            <b>
              <Hash /> {ch}
            </b>
            <div className="dc-tools" aria-hidden>
              <svg viewBox="0 0 20 20" width="18" height="18">
                <path d="M10 3.2a4.2 4.2 0 0 0-4.2 4.2v2.6L4.4 13h11.2L14.2 10V7.4A4.2 4.2 0 0 0 10 3.2zM8.4 14.6a1.7 1.7 0 0 0 3.2 0" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
              </svg>
              <svg viewBox="0 0 20 20" width="18" height="18">
                <path d="m12.6 3.4 4 4-2 .6-2.6 2.6.2 3.2-1.2 1.2-2.6-2.6L4.6 15.4M7.2 10.8 4.6 8.2 5.8 7l3.2.2 2.6-2.6z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" />
              </svg>
              <svg viewBox="0 0 20 20" width="18" height="18">
                <circle cx="8" cy="7" r="2.8" fill="none" stroke="currentColor" strokeWidth="1.4" />
                <path d="M2.8 15.6c.5-2.8 2.6-4.2 5.2-4.2s4.7 1.4 5.2 4.2M13 4.6a2.6 2.6 0 0 1 0 5M14.6 11.6c1.6.5 2.4 1.8 2.6 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
            </div>
          </div>
          <div className="dc-msgs" key={ch}>
            {msgs.map((m, i) => {
              const same = i > 0 && msgs[i - 1].who === m.who;
              return (
                <div className={"dc-m" + (same ? " same" : "")} key={m.who + i + m.text}>
                  {same ? <span className="dc-av dc-gap" /> : <Face {...PEOPLE[m.who]} />}
                  <div>
                    {!same && (
                      <p className="dc-meta">
                        <b>{m.who}</b>
                        <small>{m.time}</small>
                      </p>
                    )}
                    <p className="dc-t">
                      {m.text.split(/(@\w+)/).map((part, j) => (j % 2 ? <span key={j} className="dc-at">{part}</span> : part))}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          <p className={"dc-typing" + (typing && !reduced ? " on" : "")}>
            <span className="dots" aria-hidden>
              <i />
              <i />
              <i />
            </span>
            <b>{typing ?? ""}</b> is typing…
          </p>
          <div className="dc-in">
            <span className="dc-plus" aria-hidden>
              +
            </span>
            Message #{ch}
          </div>
        </div>
      </div>
    </div>
  );
}
