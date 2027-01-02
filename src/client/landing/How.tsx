import { useI18n } from "../i18n";

const W = {
  en: { h: "How it works", steps: [["Answer a few questions", "Birth date, grade, country, interests. You can change them any time."], ["See what fits you", "Each rule is checked. What is unknown stays marked as unknown."], ["Do one step at a time", "You see only the next task. You send the application yourself."]], alt: "The StudentRise questionnaire" },
  ru: { h: "Как это работает", steps: [["Ответь на несколько вопросов", "Дата рождения, класс, страна, интересы. Изменить можно когда угодно."], ["Увидишь, что тебе подходит", "Проверяется каждое правило. Неизвестное так и помечено."], ["Делай по одному шагу", "Перед тобой только следующая задача. Заявку отправляешь ты."]], alt: "Анкета StudentRise" },
  uz: { h: "Qanday ishlaydi", steps: [["Bir necha savolga javob ber", "Tug‘ilgan sana, sinf, davlat, qiziqishlar. Istalgan payt o‘zgartirasan."], ["Senga mosini ko‘rasan", "Har bir qoida tekshiriladi. Noma’lum narsa noma’lum deb qoladi."], ["Bittadan qadam qo‘y", "Faqat keyingi vazifa ko‘rinadi. Arizani o‘zing yuborasan."]], alt: "StudentRise anketasi" },
};

/** Three sentences beside a real screen of the product. */
export function How() {
  const { lang } = useI18n();
  const w = W[lang];
  return (
    <section className="z-sec hw" id="how">
      <div className="z-wrap">
        <h2>{w.h}</h2>
        <div className="hw-in">
          <ol>
            {w.steps.map(([h, p]) => (
              <li key={h}>
                <h3>{h}</h3>
                <p>{p}</p>
              </li>
            ))}
          </ol>
          <figure>
            <img src={`/shots/questions-${lang}.png`} alt={w.alt} width={1120} height={1520} loading="lazy" />
          </figure>
        </div>
      </div>
    </section>
  );
}
