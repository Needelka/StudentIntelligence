/**
 * Preparation for each kind of event: what it usually takes, and four weeks of work towards it.
 * This is general advice, not a rule of any particular event, and the screens say so.
 */
import type { Activity } from "./activity";
import type { Lang } from "./schema";

type Text = [en: string, ru: string, uz: string];
export const pickText = (x: Text, lang: Lang) => x[lang === "ru" ? 1 : lang === "uz" ? 2 : 0];

interface Prep {
  /** skill ids from the fixed list that this kind of event leans on */
  skills: string[];
  weeks: [Text, Text, Text, Text];
}

const PREP: Record<Activity, Prep> = {
  olympiad: { skills: ["Problem solving"], weeks: [
    ["Solve one past paper and mark the topics you could not do", "Реши один прошлый вариант и выпиши темы, где не получилось", "O‘tgan yilgi bitta variantni yeching va qiynalgan mavzularni yozing"],
    ["Study the two weakest topics, 5 problems each", "Разбери две самые слабые темы, по 5 задач на каждую", "Eng zaif ikki mavzuni o‘rganing, har biriga 5 ta masala"],
    ["Solve a second paper with a timer", "Реши второй вариант на время", "Ikkinchi variantni vaqtga qarab yeching"],
    ["Go through your mistakes and repeat those problems", "Разбери ошибки и перерешай эти задачи", "Xatolarni tahlil qilib, o‘sha masalalarni qayta yeching"],
  ] },
  research: { skills: ["Research", "Writing", "Public speaking"], weeks: [
    ["Choose one question you can test yourself and read 3 sources about it", "Выбери один вопрос, который можешь проверить сам, и прочитай о нём 3 источника", "O‘zingiz tekshira oladigan bitta savol tanlang va 3 ta manba o‘qing"],
    ["Write the method and find a teacher or mentor to check it", "Опиши метод и найди учителя или наставника, который его проверит", "Usulni yozing va uni tekshiradigan ustoz toping"],
    ["Run the experiment or collect the data and keep a log", "Проведи опыт или собери данные и веди журнал", "Tajriba o‘tkazing yoki ma’lumot yig‘ing va kundalik yuriting"],
    ["Write up the result and practise a 3-minute explanation", "Оформи результат и отрепетируй рассказ на 3 минуты", "Natijani yozing va 3 daqiqalik tushuntirishni mashq qiling"],
  ] },
  video: { skills: ["Video editing", "Public speaking"], weeks: [
    ["Pick one idea and explain it to a friend in 2 minutes", "Выбери одну идею и объясни её другу за 2 минуты", "Bitta g‘oyani tanlab, do‘stingizga 2 daqiqada tushuntiring"],
    ["Write the script and draw the shots", "Напиши сценарий и нарисуй кадры", "Ssenariy yozing va kadrlarni chizing"],
    ["Film and edit a first cut", "Сними и смонтируй первую версию", "Birinchi variantni suratga olib montaj qiling"],
    ["Show it to three people, fix what was unclear", "Покажи трём людям и исправь непонятные места", "Uch kishiga ko‘rsating va tushunarsiz joylarni tuzating"],
  ] },
  project: { skills: ["Teamwork", "Project management"], weeks: [
    ["Choose a real problem and ask 5 people who have it", "Выбери настоящую проблему и расспроси 5 человек, у которых она есть", "Haqiqiy muammoni tanlab, unga duch kelgan 5 kishidan so‘rang"],
    ["Build the team and a first rough version", "Собери команду и первую черновую версию", "Jamoa tuzib, dastlabki qoralama variantni yarating"],
    ["Test it with real users and write down what broke", "Проверь на настоящих людях и запиши, что не работает", "Haqiqiy odamlarda sinab, ishlamagan joylarni yozing"],
    ["Fix the main problems and prepare the description and demo", "Исправь главное и подготовь описание и демо", "Asosiy kamchiliklarni tuzatib, tavsif va demo tayyorlang"],
  ] },
  pitch: { skills: ["Entrepreneurship", "Public speaking", "Teamwork"], weeks: [
    ["Describe the problem and who would use your solution", "Опиши проблему и тех, кому нужно твоё решение", "Muammoni va yechimingiz kimga kerakligini yozing"],
    ["Talk to 10 possible users and change the idea where needed", "Поговори с 10 возможными пользователями и поправь идею", "10 ta bo‘lajak foydalanuvchi bilan gaplashib, g‘oyani moslang"],
    ["Make a short presentation: problem, solution, money, team", "Сделай короткую презентацию: проблема, решение, деньги, команда", "Qisqa taqdimot qiling: muammo, yechim, pul, jamoa"],
    ["Rehearse the pitch with a timer and answer hard questions", "Отрепетируй выступление на время и ответь на трудные вопросы", "Chiqishni vaqtga qarab mashq qiling va qiyin savollarga javob bering"],
  ] },
  hackathon: { skills: ["Teamwork", "Web development"], weeks: [
    ["Read the rules and find one or two teammates", "Прочитай правила и найди одного-двух напарников", "Qoidalarni o‘qib, bir-ikki sherik toping"],
    ["Build a tiny practice app from start to finish", "Сделай маленькое тренировочное приложение от начала до конца", "Kichik mashq ilovasini boshidan oxirigacha yarating"],
    ["Set up the repository and split the roles", "Заведи репозиторий и распредели роли", "Repozitoriy ochib, vazifalarni bo‘lib oling"],
    ["Practise a 2-minute demo", "Отрепетируй демо на 2 минуты", "2 daqiqalik demoni mashq qiling"],
  ] },
  essay: { skills: ["Writing"], weeks: [
    ["Read the question and two past winning entries if published", "Разбери тему и прочитай две работы прошлых победителей, если они опубликованы", "Mavzuni tahlil qiling, e’lon qilingan bo‘lsa, ikki g‘olib ishini o‘qing"],
    ["Write your position in one sentence and a plan", "Сформулируй позицию одним предложением и составь план", "Fikringizni bir gapda yozib, reja tuzing"],
    ["Write the full draft", "Напиши полный черновик", "To‘liq qoralama yozing"],
    ["Get feedback, cut to the word limit, check sources", "Получи отзыв, уложись в объём, проверь источники", "Fikr oling, hajmga moslang, manbalarni tekshiring"],
  ] },
  application: { skills: ["Writing"], weeks: [
    ["List your activities with what you did and how long", "Выпиши свои занятия: что делал и как долго", "Faoliyatlaringizni yozing: nima qildingiz va qancha vaqt"],
    ["Write first drafts of the essays", "Напиши черновики эссе", "Esselarning qoralamasini yozing"],
    ["Ask a teacher for a recommendation and gather grades", "Попроси учителя о рекомендации и собери оценки", "Ustozdan tavsiyanoma so‘rang va baholarni yig‘ing"],
    ["Get feedback on the essays and rewrite", "Получи отзыв на эссе и перепиши", "Esselarga fikr olib, qayta yozing"],
  ] },
  debate: { skills: ["Debate", "Public speaking"], weeks: [
    ["Watch one recorded round and note how arguments are built", "Посмотри запись одного раунда и разбери, как строятся аргументы", "Bitta raund yozuvini ko‘rib, dalillar qanday tuzilishini yozing"],
    ["Prepare for and against on two topics", "Подготовь «за» и «против» по двум темам", "Ikki mavzu bo‘yicha «ha» va «yo‘q» dalillarini tayyorlang"],
    ["Hold two practice speeches with a timer", "Проведи два тренировочных выступления на время", "Vaqtga qarab ikki mashq nutqi so‘zlang"],
    ["Get feedback and fix the weakest point", "Получи отзыв и подтяни самое слабое место", "Fikr olib, eng zaif tomonni kuchaytiring"],
  ] },
  art: { skills: ["Drawing"], weeks: [
    ["Read the theme and size rules, sketch 5 ideas", "Прочитай тему и требования, сделай 5 эскизов", "Mavzu va talablarni o‘qib, 5 ta eskiz chizing"],
    ["Choose one sketch and collect references", "Выбери один эскиз и собери референсы", "Bitta eskizni tanlab, namunalar yig‘ing"],
    ["Make the final work", "Сделай чистовую работу", "Yakuniy ishni bajaring"],
    ["Check the file requirements and write the description", "Проверь требования к файлу и напиши описание", "Fayl talablarini tekshirib, tavsif yozing"],
  ] },
  music: { skills: ["Music"], weeks: [
    ["Read the categories and choose what to perform or write", "Прочитай номинации и выбери, что играть или писать", "Yo‘nalishlarni o‘qib, nima ijro etish yoki yozishni tanlang"],
    ["Work through the hardest parts slowly", "Медленно разбери самые трудные места", "Eng qiyin joylarni sekin mashq qiling"],
    ["Make a practice recording and listen critically", "Сделай пробную запись и послушай критически", "Sinov yozuvini qilib, tanqidiy tinglang"],
    ["Record the final version", "Запиши финальную версию", "Yakuniy variantni yozib oling"],
  ] },
  robots: { skills: ["Robotics", "Arduino", "Teamwork"], weeks: [
    ["Read this season's task and find a team or club", "Прочитай задание сезона и найди команду или кружок", "Mavsum topshirig‘ini o‘qib, jamoa yoki to‘garak toping"],
    ["Build a simple robot that moves and reads one sensor", "Собери простого робота, который ездит и читает один датчик", "Yuradigan va bitta datchikni o‘qiydigan oddiy robot yig‘ing"],
    ["Solve one part of the task", "Реши одну часть задания", "Topshiriqning bir qismini bajaring"],
    ["Test ten runs and fix what fails", "Сделай десять прогонов и исправь сбои", "O‘n marta sinab, xatolarni tuzating"],
  ] },
  game: { skills: ["Chess"], weeks: [
    ["Play 5 games and find your typical mistake", "Сыграй 5 партий и найди свою частую ошибку", "5 ta o‘yin o‘ynab, tez-tez qiladigan xatoingizni toping"],
    ["Solve 10 tactics puzzles a day", "Решай по 10 задач на тактику в день", "Har kuni 10 ta taktik masala yeching"],
    ["Learn one opening for each colour", "Выучи по одному дебюту за каждый цвет", "Har bir rang uchun bitta debyut o‘rganing"],
    ["Play with tournament time control and review the games", "Играй с турнирным контролем и разбирай партии", "Turnir vaqt nazorati bilan o‘ynab, partiyalarni tahlil qiling"],
  ] },
  coding: { skills: ["Python", "C++", "Problem solving"], weeks: [
    ["Solve 5 easy problems from past rounds", "Реши 5 простых задач прошлых раундов", "O‘tgan raundlardan 5 ta oson masala yeching"],
    ["Learn one technique you lacked and solve 5 problems with it", "Выучи один приём, которого не хватило, и реши на него 5 задач", "Yetishmagan bitta usulni o‘rganib, unga 5 ta masala yeching"],
    ["Take a practice round with a timer", "Пройди тренировочный раунд на время", "Vaqtga qarab mashq raundida qatnashing"],
    ["Upsolve the problems you missed", "Дореши то, что не успел", "Ulgurmagan masalalarni yeching"],
  ] },
  platform: { skills: [], weeks: [
    ["Create an account and look at what it offers", "Создай аккаунт и посмотри, что там есть", "Akkaunt ochib, imkoniyatlarni ko‘ring"],
    ["Pick one topic and finish the first part", "Выбери одну тему и пройди первую часть", "Bitta mavzuni tanlab, birinchi qismini tugating"],
    ["Keep a steady pace: three sessions a week", "Занимайся регулярно: три раза в неделю", "Muntazam shug‘ullaning: haftasiga uch marta"],
    ["Save one result to your achievements", "Запиши один результат в достижения", "Bitta natijani yutuqlarga yozing"],
  ] },
};

const UNKNOWN: Prep = { skills: [], weeks: [
  ["Find out the exact format on the official page", "Уточни точный формат на официальной странице", "Aniq formatni rasmiy sahifadan bilib oling"],
  ["Look at what past participants submitted", "Посмотри, что сдавали прошлые участники", "Oldingi qatnashchilar nima topshirganini ko‘ring"],
  ["Make one sample of your own", "Сделай свой пробный вариант", "O‘zingizning sinov variantingizni tayyorlang"],
  ["Get feedback and improve it", "Получи отзыв и доработай", "Fikr olib, yaxshilang"],
] };

export const prepOf = (a: Activity | null) => (a ? PREP[a] : UNKNOWN);

/** Skills this kind of event leans on that the profile does not show yet. */
export const gapsOf = (a: Activity | null, have: string[]) => {
  const need = prepOf(a).skills;
  // any one programming language covers the other
  const hasCode = have.includes("Python") || have.includes("C++");
  return need.filter((s) => !have.includes(s) && !(hasCode && (s === "Python" || s === "C++")));
};

/** When a week counts as finished. Same shape for every kind of event: start, core work, full attempt, review. */
export const DONE_WHEN: Text[] = [
  ["you can write down in two lines what you learned and what is still missing", "можешь в двух строках записать, что понял и чего ещё не хватает", "nimani tushunganingiz va nima yetishmayotganini ikki qatorda yoza olasiz"],
  ["there is a first version or solved work you can show someone", "есть черновик или решённые задания, которые можно кому-то показать", "birovga ko‘rsatsa bo‘ladigan qoralama yoki bajarilgan ish bor"],
  ["one full attempt exists from start to finish", "есть одна полная попытка от начала до конца", "boshidan oxirigacha bitta to‘liq urinish bor"],
  ["mistakes are fixed and the version you would submit is ready", "ошибки исправлены и готова версия, которую не стыдно сдать", "xatolar tuzatilgan va topshiriladigan variant tayyor"],
];
/** A planning estimate, not a measurement; the screen says so. */
export const HOURS_PER_WEEK = 3;

/** Something a student could show for a skill. */
export const PROOF: Record<string, Text> = {
  "Problem solving": ["one past paper solved, with your notes on mistakes", "решённый прошлый вариант с разбором ошибок", "xatolari tahlil qilingan o‘tgan yilgi variant"],
  Research: ["a research log with your question and three sources", "журнал: вопрос исследования и три источника", "savol va uchta manba yozilgan tadqiqot kundaligi"],
  Writing: ["one finished text of your own", "один законченный собственный текст", "o‘zingiz yozgan bitta tugallangan matn"],
  "Public speaking": ["a two-minute recording of you explaining the idea", "двухминутная запись, где ты объясняешь идею", "g‘oyani tushuntirayotgan ikki daqiqalik yozuv"],
  "Video editing": ["a short edited video", "короткий смонтированный ролик", "qisqa montaj qilingan video"],
  Teamwork: ["a note on who did what in a team task", "запись, кто что делал в командном задании", "jamoaviy ishda kim nima qilgani yozuvi"],
  "Project management": ["a task list with dates that you kept", "список задач с датами, который ты вёл", "sanali vazifalar ro‘yxati"],
  Entrepreneurship: ["notes from talks with possible users", "заметки после разговоров с будущими пользователями", "bo‘lajak foydalanuvchilar bilan suhbat qaydlari"],
  "Web development": ["a small working page in a repository", "маленькая рабочая страница в репозитории", "repozitoriydagi kichik ishlaydigan sahifa"],
  Debate: ["a recording of a practice speech", "запись тренировочного выступления", "mashq nutqi yozuvi"],
  Drawing: ["five sketches and one finished piece", "пять эскизов и одна готовая работа", "beshta eskiz va bitta tayyor ish"],
  Music: ["a practice recording", "пробная запись", "sinov yozuvi"],
  Robotics: ["a video of your robot doing one task", "видео, где робот выполняет одно задание", "robot bitta vazifani bajarayotgan video"],
  Arduino: ["a sketch that reads a sensor, with a photo of the circuit", "скетч, читающий датчик, и фото схемы", "datchikni o‘qiydigan sketch va sxema surati"],
  Chess: ["five analysed games", "пять разобранных партий", "beshta tahlil qilingan partiya"],
  Python: ["solved problems in a repository", "решённые задачи в репозитории", "repozitoriydagi yechilgan masalalar"],
  "C++": ["solved problems in a repository", "решённые задачи в репозитории", "repozitoriydagi yechilgan masalalar"],
};

/** A full month only fits when the deadline leaves room for it. */
export const SHORT_DAYS = 14;
