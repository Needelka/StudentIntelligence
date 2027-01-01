import { Link } from "react-router-dom";
import { BrandMark } from "../components/ui";
import { LangSwitch } from "../components/LangSwitch";
import { useI18n } from "../i18n";
import { get, useAsync } from "../lib";
import type { Lang } from "../../shared/schema";

type Block = [heading: string, lines: string[]];
const TEXT: Record<Lang, { title: string; updated: string; intro: string; blocks: Block[]; contact: string; noContact: string; home: string }> = {
  ru: {
    title: "Политика конфиденциальности",
    updated: "Обновлено 29 декабря 2026 года",
    intro: "StudentRise — проект школьной команды. Здесь простыми словами написано, какие данные мы берём, зачем и как их удалить.",
    blocks: [
      ["Что собираем", ["Дата рождения, класс, год выпуска и страна проживания: чтобы проверить правила программ.", "Интересы, навыки, языки, цели и проекты, если ты их укажешь: чтобы подбирать события и подготовку.", "Имя и почта при регистрации. Пароль хранится только в зашифрованном виде (хеш). При входе через Google мы получаем имя, почту и фото профиля.", "Твой план, достижения, эссе и сообщения в чате.", "Гражданство спрашивать при старте мы не будем: его можно добавить в профиле, если конкретная программа зависит от него."]],
      ["Где хранится и кто видит", ["Данные лежат в базе на сервере сайта (хостинг Render). Другие пользователи их не видят. У команды проекта есть технический доступ к серверу.", "Письма подтверждения отправляются через сервис Resend: он получает твою почту.", "Мы не продаём данные и не показываем рекламу."]],
      ["Искусственный интеллект", ["Чат и разговор с Ustoz отвечают через внешний ИИ-сервис (Groq или Anthropic).", "Ему передаются твои сообщения, прикреплённые файлы и нужные для ответа данные профиля (возраст, класс, страна, интересы, навыки, цели, план). Почта и пароль не передаются.", "Не присылай в чат паспорт, адрес, телефон и другие лишние личные данные."]],
      ["Куки и браузер", ["Один служебный файл cookie держит тебя в системе. Без аккаунта профиль привязан только к этому браузеру: очистишь его, и профиль пропадёт."]],
      ["Как получить и удалить данные", ["Профиль → «Твои данные»: там можно скачать всё в файле и удалить аккаунт вместе с данными.", "Если тебе меньше 16 лет, пользуйся сайтом с согласия родителей или опекуна. Они могут попросить удалить твои данные."]],
    ],
    contact: "Вопросы и просьбы об удалении:",
    noContact: "Вопросы и просьбы об удалении можно передать команде проекта.",
    home: "На главную",
  },
  en: {
    title: "Privacy policy",
    updated: "Updated 29 December 2026",
    intro: "StudentRise is a school team’s project. In plain words: what we collect, why, and how to delete it.",
    blocks: [
      ["What we collect", ["Date of birth, grade, school leaving year and country of residence: to check programme rules.", "Interests, skills, languages, goals and projects, if you give them: to choose events and preparation.", "Name and email at sign-up. The password is stored only as a hash. With Google sign-in we receive your name, email and profile photo.", "Your plan, achievements, essays and chat messages.", "Citizenship is not asked at the start: add it on your profile if a particular programme depends on it."]],
      ["Where it is kept and who sees it", ["Data sits in a database on the site’s server (hosted by Render). Other users cannot see it. The project team has technical access to the server.", "Confirmation emails are sent through Resend, which receives your email address.", "We do not sell data or show advertising."]],
      ["Artificial intelligence", ["The chat and the Ustoz interview are answered by an external AI service (Groq or Anthropic).", "It receives your messages, attached files and the profile details needed to answer (age, grade, country, interests, skills, goals, plan). Your email and password are not sent.", "Do not send passports, home addresses, phone numbers or other private details in the chat."]],
      ["Cookies and the browser", ["One technical cookie keeps you signed in. Without an account the profile is tied to this browser only: clear it and the profile is gone."]],
      ["Getting and deleting your data", ["Profile → “Your data”: download everything as a file, or delete the account with its data.", "If you are under 16, use the site with a parent’s or guardian’s consent. They may ask for your data to be deleted."]],
    ],
    contact: "Questions and deletion requests:",
    noContact: "Questions and deletion requests can be passed to the project team.",
    home: "Home",
  },
  uz: {
    title: "Maxfiylik siyosati",
    updated: "2026-yil 29-dekabrda yangilangan",
    intro: "StudentRise — maktab jamoasining loyihasi. Qaysi ma’lumotni olishimiz, nima uchun va qanday o‘chirish oddiy tilda yozilgan.",
    blocks: [
      ["Nimalarni yig‘amiz", ["Tug‘ilgan sana, sinf, bitiruv yili va yashash davlati: dastur qoidalarini tekshirish uchun.", "Qiziqishlar, ko‘nikmalar, tillar, maqsad va loyihalar (kiritsangiz): tadbir va tayyorgarlikni tanlash uchun.", "Ro‘yxatdan o‘tishda ism va pochta. Parol faqat xesh ko‘rinishida saqlanadi. Google orqali kirganda ism, pochta va profil rasmi olinadi.", "Rejangiz, yutuqlar, esselar va chatdagi xabarlar.", "Fuqarolik boshida so‘ralmaydi: biror dastur unga bog‘liq bo‘lsa, profilda qo‘shasiz."]],
      ["Qayerda saqlanadi va kim ko‘radi", ["Ma’lumotlar sayt serveridagi bazada turadi (Render xostingi). Boshqa foydalanuvchilar ko‘rmaydi. Loyiha jamoasining serverga texnik kirishi bor.", "Tasdiqlash xatlari Resend xizmati orqali yuboriladi: u pochtangizni oladi.", "Ma’lumotlarni sotmaymiz va reklama ko‘rsatmaymiz."]],
      ["Sun’iy intellekt", ["Chat va Ustoz suhbati tashqi AI xizmati (Groq yoki Anthropic) orqali javob beradi.", "Unga xabarlaringiz, biriktirilgan fayllar va javob uchun kerakli profil ma’lumotlari (yosh, sinf, davlat, qiziqishlar, ko‘nikmalar, maqsad, reja) yuboriladi. Pochta va parol yuborilmaydi.", "Chatga pasport, uy manzili, telefon kabi shaxsiy ma’lumotlarni yubormang."]],
      ["Cookie va brauzer", ["Bitta texnik cookie sizni tizimda ushlab turadi. Akkauntsiz profil faqat shu brauzerga bog‘langan: tozalasangiz, profil yo‘qoladi."]],
      ["Ma’lumotni olish va o‘chirish", ["Profil → «Ma’lumotlaringiz»: hammasini fayl qilib yuklab olish yoki akkauntni ma’lumotlari bilan o‘chirish mumkin.", "16 yoshga to‘lmagan bo‘lsangiz, saytdan ota-ona yoki vasiy roziligi bilan foydalaning. Ular ma’lumotlaringizni o‘chirishni so‘rashi mumkin."]],
    ],
    contact: "Savollar va o‘chirish so‘rovlari:",
    noContact: "Savol va o‘chirish so‘rovlarini loyiha jamoasiga yetkazishingiz mumkin.",
    home: "Bosh sahifa",
  },
};

export function Privacy() {
  const { lang } = useI18n();
  const x = TEXT[lang];
  const cfg = useAsync(() => get<{ contact?: string | null }>("/auth/config"), []);
  return (
    <main className="x-doc">
      <header>
        <Link to="/" className="x-doc-brand">
          <BrandMark />
          StudentRise
        </Link>
        <LangSwitch />
      </header>
      <h1>{x.title}</h1>
      <p className="x-doc-date">{x.updated}</p>
      <p>{x.intro}</p>
      {x.blocks.map(([h, lines]) => (
        <section key={h}>
          <h2>{h}</h2>
          <ul>
            {lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
      ))}
      <p>{x.contact} <a href={`mailto:${cfg.data?.contact || "arslonovalisher095@gmail.com"}`}>{cfg.data?.contact || "arslonovalisher095@gmail.com"}</a></p>
      <Link to="/" className="x-doc-btn">
        {x.home}
      </Link>
    </main>
  );
}
