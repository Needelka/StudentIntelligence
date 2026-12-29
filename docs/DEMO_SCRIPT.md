# Сценарий демо-видео (2:45)

Говорить по-английски. Видео должно открываться по ссылке без запроса доступа. Перед записью открой карточку
YYGS и проверь на официальном сайте, что дедлайн и требования не изменились.

| Время | Что на экране | Что сказать |
| --- | --- | --- |
| 0:00 | Первый экран сайта | "Middle and High School division. We are [team]. Students find programmes late and can't tell if they are eligible." |
| 0:20 | Анкета: дата рождения, класс, страна, интересы | "A short profile: only what the rules actually ask about." |
| 0:40 | Все события: карточки с причинами | "Each card says why it is shown: interest, age, country. No magic score." |
| 1:00 | Карточка YYGS: разбор по требованиям | "Every requirement has a status, a source and a check date. What the organiser didn't publish we say we don't know." |
| 1:30 | Изменить класс/год выпуска в профиле, блок «Что изменилось» | "Change one answer and the list changes." |
| 1:45 | В план, чек-лист, отметить задачу, «Следующий шаг» | "A short weekly plan, and always one next step." |
| 2:15 | README: схема, `npm test` | "Eligibility is plain code with tests. AI helps in the chat and never decides eligibility. We built with AI tools and disclose it." |
| 2:35 | Главная | "StudentRise turns looking for opportunities into a personal plan you can check." |

## Вопросы судей: что ответить

| Вопрос | Ответ и где показать |
| --- | --- |
| Откуда требования? | Ссылка «Источник» и дата под каждым требованием. |
| Что если сайт молчит? | Статус «Не опубликовано», соответствие не подтверждается. |
| Где факт, а где совет? | Факты с источником; «Общий совет» помечен отдельно. |
| Чем лучше Google и ChatGPT? | Профиль + проверка по правилам кодом + план в одном месте, без выдуманных фактов. |
| Где персонализация? | Показать «Что изменилось в подборке». |
| Что сделано во время хакатона? | История коммитов и раздел Prior work. Только правда. |
| Как проверяли правила? | `scripts/test-rules.ts`: границы возраста, неизвестные данные, страна, дедлайн. |
| Кто из учеников тестировал? | Только те, кто реально тестировал (`USER_TEST.md`). Если никто, так и сказать. |

Каждый участник должен своими словами объяснить хотя бы один модуль: `eligibility.ts`, `plan.ts`,
`routes.ts`, страницу в `src/client/pages`.
