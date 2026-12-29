import { Link } from "react-router-dom";
import { useI18n } from "../i18n";

const TEXT = {
  ru: ["Что собираем: имя, дату рождения, класс, страну, гражданство, интересы, навыки, загруженные файлы и сообщения в чате.", "Зачем: чтобы проверять требования программ и составлять план.", "Где: на сервере сайта (хостинг Render).", "ИИ: для ответов и разбора текстов данные профиля, сообщения и файлы могут передаваться внешнему сервису Anthropic.", "Удаление: в профиле, вкладка «Ваши данные». Там же можно всё скачать.", "Если тебе мало лет, заполняй анкету вместе с родителями."],
  en: ["We collect: name, birth date, grade, country, citizenship, interests, skills, uploaded files and chat messages.", "Why: to check program rules and build your plan.", "Where: on the site's server (Render hosting).", "AI: profile data, messages and files may be sent to Anthropic, an external AI service, to produce answers.", "Deletion: Profile, “Your data” tab. You can also download everything there.", "If you are young, fill in the form together with a parent."],
  uz: ["Nimalarni yig‘amiz: ism, tug‘ilgan sana, sinf, davlat, fuqarolik, qiziqishlar, ko‘nikmalar, fayllar va chat xabarlari.", "Nima uchun: dastur talablarini tekshirish va reja tuzish uchun.", "Qayerda: sayt serverida (Render).", "SI: javob berish uchun profil ma’lumotlari, xabarlar va fayllar tashqi Anthropic xizmatiga yuborilishi mumkin.", "O‘chirish: profildagi ma’lumotlar bo‘limida. U yerda yuklab olish ham mumkin.", "Yoshing kichik bo‘lsa, anketani ota-onang bilan to‘ldir."],
};

export function Privacy() {
  const { t, lang } = useI18n();
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: 24 }}>
      <h1>{t("p.link")}</h1>
      {TEXT[lang].map((p) => <p key={p}>{p}</p>)}
      <Link to="/">StudentRise</Link>
    </main>
  );
}

export function NotFound() {
  const { t } = useI18n();
  return (
    <main style={{ padding: 24 }}>
      <h1>{t("nf.title")}</h1>
      <Link to="/">StudentRise</Link>
    </main>
  );
}
