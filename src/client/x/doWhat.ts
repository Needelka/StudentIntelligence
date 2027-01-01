import devpost from "../../../data/devpost-list.json";
import { activityOf, type Activity } from "../../shared/activity";
import type { Lang, Opportunity } from "../../shared/schema";

type T = Record<Lang, string>;
const w = (ru: string, en: string, uz: string): T => ({ ru, en, uz });

/** Written by hand from each record's own description. */
const BY_ID: Record<string, T> = {
  "cosmo-hacks-2026": w("Создать проект, который решает проблему школьников или их сообщества. Сдать код на GitHub и видео 2–3 минуты", "Build a project that solves a problem of students or their community. Submit code on GitHub and a 2–3 minute video", "O‘quvchilar yoki ularning jamoasi muammosini hal qiladigan loyiha yaratish. GitHub’da kod va 2–3 daqiqalik video topshirish"),
  "yygs-2027": w("Подать заявку на 2 недели учёбы в Йельском университете летом", "Apply for a two-week summer program at Yale", "Yel universitetida yozgi 2 haftalik o‘qishga ariza berish"),
  "diamond-challenge-2027": w("Придумать бизнес или социальный проект командой и отправить его концепцию", "Invent a business or social venture as a team and submit the concept", "Jamoa bilan biznes yoki ijtimoiy loyiha o‘ylab, konsepsiyasini yuborish"),
  "conrad-challenge-2027": w("Командой придумать решение реальной проблемы и написать бизнес-план", "As a team, solve a real-world problem and write a business plan", "Jamoa bilan real muammoga yechim topib, biznes-reja yozish"),
  "technovation-girls-2027": w("Командой сделать приложение против проблемы своего района, снять питч и написать бизнес-план", "As a team, build an app for a community problem, film a pitch and write a business plan", "Jamoa bilan mahalla muammosi uchun ilova qilib, pitch video va biznes-reja tayyorlash"),
  "flex-uzbekistan": w("Пройти 3 тура отбора, чтобы год учиться в школе США и жить в семье", "Pass three selection rounds to study one year at a US school with a host family", "AQSh maktabida bir yil o‘qish uchun 3 bosqichli saralashdan o‘tish"),
  "uwc-uzbekistan": w("Пройти отбор на двухлетний диплом IB в школе UWC за границей", "Get selected for the two-year IB Diploma at a UWC school abroad", "Chet eldagi UWC maktabida 2 yillik IB diplomi uchun saralashdan o‘tish"),
  "nasa-space-apps": w("За 2 дня решить задачу на открытых данных NASA вместе с командой", "Solve a challenge with NASA open data in two days with a team", "NASA ochiq ma’lumotlari bilan 2 kunda jamoaviy masala yechish"),
  "breakthrough-junior-challenge": w("Снять видео до 2 минут и объяснить идею из физики, биологии или математики", "Film a video under two minutes explaining a physics, biology or maths idea", "Fizika, biologiya yoki matematikadagi g‘oyani 2 daqiqagacha videoda tushuntirish"),
  "rise-global-winners": w("Программа поддержки талантов 15–17 лет; новый набор не объявлен", "Talent support program for ages 15–17; no new intake announced", "15–17 yoshli iqtidorlar dasturi; yangi qabul e’lon qilinmagan"),
  "uzspace-hackathon-2026": w("За 24 часа в Ташкенте сделать решение на спутниковых данных", "Build a solution on satellite data in 24 hours in Tashkent", "Toshkentda 24 soatda sun’iy yo‘ldosh ma’lumotlari asosida yechim yaratish"),
};

const key = (s: string) => s.trim().toLowerCase();
const THEMES = new Map((devpost as { name: string; themes: string }[]).map((d) => [key(d.name), d.themes]));
const THEME: [string, T][] = [
  ["Machine Learning/AI", w("с искусственным интеллектом", "using AI", "sun’iy intellekt bilan")],
  ["AR/VR", w("в дополненной или виртуальной реальности", "in AR or VR", "AR yoki VR’da")],
  ["Blockchain", w("на блокчейне", "on blockchain", "blokcheynda")],
  ["Cybersecurity", w("для защиты от взломов", "for cybersecurity", "kiberhimoya uchun")],
  ["Gaming", w("в виде игры", "as a game", "o‘yin shaklida")],
  ["Health", w("про здоровье людей", "about health", "salomatlik haqida")],
  ["Education", w("помогающий учиться", "that helps people learn", "o‘qishga yordam beradigan")],
  ["Social Good", w("решающий проблему общества", "solving a social problem", "jamiyat muammosini hal qiladigan")],
  ["Fintech", w("про деньги и платежи", "about money and payments", "pul va to‘lovlar haqida")],
  ["IoT", w("с умными устройствами", "with smart devices", "aqlli qurilmalar bilan")],
  ["Mobile", w("как мобильное приложение", "as a mobile app", "mobil ilova sifatida")],
  ["Web", w("как сайт или веб-сервис", "as a website or web service", "sayt yoki veb-xizmat sifatida")],
  ["Design", w("с упором на дизайн", "with a focus on design", "dizaynga urg‘u berib")],
];
const BUILD = w("Сделать проект", "Build a project", "Loyiha qilish");

/** One line about what the participant does in this very event. */
export function doWhat(o: Opportunity, lang: Lang): string {
  if (BY_ID[o.id]) return BY_ID[o.id]![lang];
  const themes = THEMES.get(key(o.name));
  if (themes) {
    const parts = THEME.filter(([k]) => themes.includes(k)).slice(0, 2).map(([, t]) => t[lang]);
    if (parts.length) return `${BUILD[lang]} ${parts.join(", ")}: «${o.name}»`;
  }
  return o.summary[lang] ?? o.summary.en;
}

/** Steps for the events written by hand, taken from what each record and official page ask for. */
const HOW_ID: Record<string, T> = {
  "cosmo-hacks-2026": w("Регистрация на Devpost → выбери свою лигу → собери прототип → код в GitHub → видео 2–3 минуты", "Register on Devpost → pick your division → build a prototype → code on GitHub → 2–3 minute video", "Devpost’da ro‘yxat → ligangni tanla → prototip yasa → kodni GitHub’ga qo‘y → 2–3 daqiqalik video"),
  "yygs-2027": w("Открой анкету → напиши эссе → попроси рекомендацию → отправь", "Open the application → write the essays → ask for a recommendation → submit", "Anketani och → esse yoz → tavsiyanoma so‘ra → yubor"),
  "diamond-challenge-2027": w("Собери команду и взрослого наставника → опиши проблему → напиши концепцию → сними питч", "Form a team with an adult advisor → define the problem → write the concept → film a pitch", "Jamoa va katta maslahatchi top → muammoni yoz → konsepsiya yoz → pitch video ol"),
  "conrad-challenge-2027": w("Команда и тренер → выбери категорию → заполни Lean Canvas → бизнес-план", "Team and coach → pick a category → fill in the Lean Canvas → business plan", "Jamoa va murabbiy → yo‘nalish tanla → Lean Canvas to‘ldir → biznes-reja"),
  "technovation-girls-2027": w("Регистрация до 11 марта → выбери проблему → сделай приложение → сними видео → отправь до 5 мая", "Register by 11 March → pick a problem → build the app → film the videos → submit by 5 May", "11-martgacha ro‘yxat → muammo tanla → ilova qil → video ol → 5-maygacha yubor"),
  "flex-uzbekistan": w("Узнай даты набора → потренируй английский → пройди тест → эссе → интервью", "Check intake dates → practise English → take the test → essays → interview", "Qabul sanasini bil → ingliz tilini mashq qil → test → esse → suhbat"),
  "uwc-uzbekistan": w("Заполни анкету → напиши эссе → собери оценки → интервью", "Fill in the application → write essays → gather grades → interview", "Anketa to‘ldir → esse yoz → baholarni yig‘ → suhbat"),
  "nasa-space-apps": w("Аккаунт Space Apps → выбери город и задачу → команда → проект за 2 дня", "Space Apps account → pick a city and challenge → team up → build in 2 days", "Space Apps akkaunti → shahar va masala tanla → jamoa → 2 kunda loyiha"),
  "breakthrough-junior-challenge": w("Выбери одну идею → напиши сценарий → сними видео → загрузи на сайт", "Pick one idea → write the script → film it → upload it", "Bitta g‘oya tanla → ssenariy yoz → video ol → saytga yukla"),
  "uzspace-hackathon-2026": w("Регистрация → команда → разберись в спутниковых данных → 24 часа работы", "Register → team up → learn the satellite data → 24 hours of building", "Ro‘yxat → jamoa → sun’iy yo‘ldosh ma’lumotini o‘rgan → 24 soat ish"),
};

const STEP: [string, T][] = [
  ["Gaming", w("сделай один играбельный уровень", "make one playable level", "bitta o‘ynaladigan bosqich yasa")],
  ["Cybersecurity", w("покажи защиту от одной угрозы", "show a defence against one threat", "bitta xavfdan himoyani ko‘rsat")],
  ["AR/VR", w("собери одну 3D-сцену", "build one 3D scene", "bitta 3D sahna yasa")],
  ["Blockchain", w("напиши один простой смарт-контракт", "write one simple smart contract", "bitta oddiy smart-kontrakt yoz")],
  ["IoT", w("собери схему или симуляцию", "wire a circuit or a simulation", "sxema yoki simulyatsiya yig‘")],
  ["Machine Learning/AI", w("подключи готовую ИИ-модель к одной задаче", "connect a ready AI model to one task", "tayyor AI modelini bitta vazifaga ula")],
  ["Mobile", w("сделай один рабочий экран приложения", "make one working app screen", "ilovaning bitta ishlaydigan ekranini yasa")],
  ["Design", w("нарисуй 3 экрана в Figma", "draw 3 screens in Figma", "Figma’da 3 ta ekran chiz")],
  ["Web", w("сделай одну рабочую страницу", "make one working page", "bitta ishlaydigan sahifa yasa")],
];
const DEVPOST = [w("Devpost → Join", "Devpost → Join", "Devpost → Join"), w("сними короткое демо", "record a short demo", "qisqa demo yoz")] as const;

const BY_ACTIVITY: Partial<Record<Activity, T>> = {
  olympiad: w("Спроси в школе о регистрации → реши прошлые задания → приди на тур", "Ask your school how to register → solve past papers → sit the round", "Maktabdan ro‘yxatni so‘ra → o‘tgan yilgi savollarni yech → turga kel"),
  research: w("Выбери вопрос → проведи опыт → оформи отчёт → подай на отбор", "Pick a question → run the experiment → write it up → enter the selection", "Savol tanla → tajriba o‘tkaz → hisobot yoz → saralashga topshir"),
  video: w("Прочитай тему → сценарий → съёмка и монтаж → загрузи ролик", "Read the theme → script → film and edit → upload", "Mavzuni o‘qi → ssenariy → suratga ol va montaj qil → yukla"),
  project: w("Выбери проблему → команда → прототип → описание и демо", "Pick a problem → team → prototype → write-up and demo", "Muammo tanla → jamoa → prototip → tavsif va demo"),
  pitch: w("Опиши проблему → спроси 10 человек → слайды → питч", "Describe the problem → ask 10 people → slides → pitch", "Muammoni yoz → 10 kishidan so‘ra → slaydlar → pitch"),
  hackathon: w("Регистрация → команда → один рабочий прототип → демо", "Register → team → one working prototype → demo", "Ro‘yxat → jamoa → bitta ishlaydigan prototip → demo"),
  essay: w("Прочитай тему → план → черновик → сократи до лимита → отправь", "Read the question → outline → draft → cut to length → send", "Mavzuni o‘qi → reja → qoralama → hajmga mosla → yubor"),
  application: w("Собери оценки → эссе → рекомендация → отправь анкету", "Gather grades → essay → recommendation → send the application", "Baholarni yig‘ → esse → tavsiyanoma → anketani yubor"),
  debate: w("Найди школьный клуб → подготовь «за» и «против» → пройди отбор", "Find a school club → prepare both sides → pass the selection", "Maktab klubini top → «ha» va «yo‘q» tayyorla → saralashdan o‘t"),
  art: w("Прочитай тему и размер → эскиз → работа → загрузи файл", "Read theme and size → sketch → final work → upload", "Mavzu va o‘lchamni o‘qi → eskiz → ish → faylni yukla"),
  music: w("Выбери номинацию → отрепетируй → запиши → отправь", "Pick a category → rehearse → record → send", "Yo‘nalish tanla → mashq qil → yozib ol → yubor"),
  robots: w("Найди школьную команду → собери робота → запрограммируй → турнир", "Find a school team → build the robot → program it → compete", "Maktab jamoasini top → robot yig‘ → dasturla → turnir"),
  game: w("Аккаунт → открой турнир → нажми Join к началу", "Account → open the tournament → press Join before it starts", "Akkaunt → turnirni och → boshlanishidan oldin Join bos"),
  coding: w("Аккаунт → Register на раунд → решай задачи на время", "Account → register for the round → solve against the clock", "Akkaunt → raundga Register → vaqtga qarshi masala yech"),
  platform: w("Аккаунт → выбери курс или задачу → делай по одной в день", "Account → pick a course or task → do one a day", "Akkaunt → kurs yoki vazifa tanla → kuniga bittadan qil"),
};
const ANY = w("Открой сайт → проверь правила → зарегистрируйся → отправь работу", "Open the site → check the rules → register → send your entry", "Saytni och → qoidani tekshir → ro‘yxatdan o‘t → ishingni yubor");

/** One short line about how to take part. */
export function howTo(o: Opportunity, lang: Lang): string {
  if (HOW_ID[o.id]) return HOW_ID[o.id]![lang];
  if (o.id.startsWith("ctf-")) return w("Открой сайт турнира → зарегистрируй команду → ищи флаги и отправляй", "Open the CTF site → register a team → find flags and submit them", "Turnir saytini och → jamoani ro‘yxatdan o‘tkaz → flag topib yubor")[lang];
  const themes = THEMES.get(key(o.name));
  const step = themes && STEP.find(([k]) => themes.includes(k))?.[1];
  if (step) return [DEVPOST[0][lang], step[lang], DEVPOST[1][lang]].join(" → ");
  const a = activityOf(o);
  return (a && BY_ACTIVITY[a]?.[lang]) || ANY[lang];
}
