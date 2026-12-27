# NOVA NEXT — чернетка повної seed-матриці дозволів

**Статус:** технічна пропозиція для перевірки; не затверджена як остаточний seed і не застосована до D1.  
**Дата:** 2026-12-27  
**Гілка:** `nova-next/phase-1-cloudflare-poc-2026-12-27`  
**Джерела:** `docs/permission-catalog-and-delegation.md`, `docs/access-control-model.md`, `docs/access-control-d1-schema.md`

## 1. Мета та правила читання

Цей документ переводить затверджену стартову матрицю з групових формулювань у конкретні записи для майбутніх таблиць `permission_catalog`, `permission_scope_rules` та `role_permissions`.

Позначення:

- **Так** — базове право ролі; це не скасовує перевірки статусу акаунта, приватності та предметних правил.
- **За призначенням** — базове право ролі, але лише для конкретного об'єкта, призначеного цьому акаунту. У `role_permissions` це `scope_mode='assigned'`.
- **Обмежено** — право не є загальним. Воно може працювати лише через окремий allowlist і додаткову перевірку операції.
- **—** — немає базового права. За принципом default-deny доступ заборонений, якщо немає іншого явно погодженого механізму.
- Для перегляду матеріалів із різними рівнями видимості використовується перевірка конкретного об'єкта (`scope_mode='object'`), а не автоматичний доступ до всього каталогу.

**Важливо:** відсутність рядка в `role_permissions` означає відмову. Не потрібно записувати негативні рядки для кожної ролі.

## 2. Повна матриця 49 наявних permission keys

| Permission key | Guest | Member | Moderator | Administrator | Owner |
|---|:---:|:---:|:---:|:---:|:---:|
| `members.view_public` | — | Так | Так | Так | Так |
| `members.edit_own` | Так | Так | Так | Так | Так |
| `members.view_operational` | — | — | — | Так | Так |
| `members.edit_operational` | — | — | — | Так | Так |
| `members.suspend` | — | — | За призначенням¹ | Так | Так |
| `members.restore` | — | — | — | Так | Так |
| `members.close` | — | — | — | Так² | Так² |
| `history.view_own` | — | Так | Так | Так | Так |
| `history.view_operational` | — | — | За призначенням | Так | Так |
| `ranks.view` | Так | Так | Так | Так | Так |
| `ranks.assign` | — | — | — | Так | Так |
| `ranks.correct_history` | — | — | — | Так | Так |
| `contributions.view_own` | — | Так | Так | Так | Так |
| `contributions.view_operational` | — | — | За призначенням | Так | Так |
| `contributions.record` | — | — | — | Так | Так |
| `contributions.correct` | — | — | — | Так | Так |
| `reports.create` | Так | Так | Так | Так | Так |
| `reports.view_assigned` | — | — | Так | Так | Так |
| `reports.view_queue` | — | — | За призначенням | Так | Так |
| `reports.resolve_assigned` | — | — | Так | Так | Так |
| `moderation.apply_limited_action` | — | — | За призначенням¹ | Так | Так |
| `events.view_available` | Так⁴ | Так | Так | Так | Так |
| `events.create` | — | — | Обмежено⁵ | Так | Так |
| `events.edit` | — | — | За призначенням | Так | Так |
| `events.publish` | — | — | За призначенням | Так | Так |
| `events.close` | — | — | За призначенням | Так | Так |
| `events.manage_participants` | — | — | За призначенням | Так | Так |
| `quests.view_available` | Так⁴ | Так | Так | Так | Так |
| `quests.create` | — | — | Обмежено⁵ | Так | Так |
| `quests.edit` | — | — | За призначенням | Так | Так |
| `quests.publish` | — | — | За призначенням | Так | Так |
| `quests.archive` | — | — | За призначенням | Так | Так |
| `quests.review_submissions` | — | — | За призначенням | Так | Так |
| `artifacts.view_available` | Так⁴ | Так | Так | Так | Так |
| `artifacts.create` | — | — | Обмежено⁵ | Так | Так |
| `artifacts.edit` | — | — | За призначенням | Так | Так |
| `artifacts.assign` | — | — | За призначенням | Так | Так |
| `artifacts.set_visibility` | — | — | За призначенням | Так | Так |
| `promocodes.view` | — | — | — | Так | Так |
| `promocodes.create` | — | — | — | Так | Так |
| `promocodes.edit` | — | — | — | Так | Так |
| `promocodes.revoke` | — | — | — | Так | Так |
| `promocodes.view_redemptions` | — | — | — | Так | Так |
| `access.view_assignments` | — | — | — | Так | Так |
| `access.grant_delegable` | — | — | — | Обмежено | Так |
| `access.revoke_delegated` | — | — | — | Обмежено | Так |
| `audit.view` | — | — | — | Так | Так |
| `system.settings.manage` | — | — | — | Обмежено | Так |
| `system.owner_transfer` | — | — | — | — | **Заблоковано³** |

¹ Moderator має право лише на тимчасове обмеження до 24 годин і тільки в призначеній області. `members.suspend` не дає права на безстрокове блокування. `moderation.apply_limited_action` також не дозволяє обійти цей ліміт через інший маршрут.

² `members.close` — критична дія. Наявність базового права дозволяє уповноваженому Administrator або Owner ініціювати процедуру, але не виконати її одноосібно. Потрібні два підтвердження від різних уповноважених акаунтів.

³ Ключ `system.owner_transfer` залишається в каталозі для майбутньої процедури, але його виконання має бути вимкнене на рівні серверної політики до визначення другого підтверджувача та процедури аварійного відновлення. Роль Owner сама по собі не повинна обходити цей блок.

⁴ Guest має базове право перевірити доступність конкретного об'єкта, але сервер повертає його лише якщо для цього об'єкта явно встановлено гостьову видимість. У seed це `scope_mode='object'`; не створювати платформний доступ до всього каталогу. Та сама перевірка видимості застосовується для інших ролей відповідно до налаштувань об'єкта.

⁵ Moderator не отримує базового права створювати об'єкти. Створення можливе лише через окремий делегований grant на відповідний `*.create` із `scope_type='platform'`, якщо Owner попередньо додав ключ до allowlist. За замовчуванням allowlist порожній і створення для Moderator вимкнене. Строк grant: стандартно 30 днів, максимум 90 днів. Після створення об'єкта подальше редагування/публікація/керування ним потребує окремого призначення на конкретний об'єкт.

## 3. Запропоновані scope rules

Нижче перелічені допустимі типи scope для кожного наявного ключа. Це технічна пропозиція. Сервер усе одно має перевіряти існування об'єкта, його тип, зв'язок із поточним користувачем та фактичне призначення.

| Permission key | Допустимий scope |
|---|---|
| `members.view_public` | `member` |
| `members.edit_own` | `member` |
| `members.view_operational` | `member` |
| `members.edit_operational` | `member` |
| `members.suspend` | `member` |
| `members.restore` | `member` |
| `members.close` | `member` |
| `history.view_own` | `member` |
| `history.view_operational` | `member` |
| `ranks.view` | `platform` |
| `ranks.assign` | `member` |
| `ranks.correct_history` | `member` |
| `contributions.view_own` | `member` |
| `contributions.view_operational` | `member` |
| `contributions.record` | `member` |
| `contributions.correct` | `member` |
| `reports.create` | `platform` |
| `reports.view_assigned` | `report` |
| `reports.view_queue` | `report`, `platform` |
| `reports.resolve_assigned` | `report` |
| `moderation.apply_limited_action` | `member` |
| `events.view_available` | `event` |
| `events.create` | `platform` |
| `events.edit` | `event` |
| `events.publish` | `event` |
| `events.close` | `event` |
| `events.manage_participants` | `event` |
| `quests.view_available` | `quest` |
| `quests.create` | `platform` |
| `quests.edit` | `quest` |
| `quests.publish` | `quest` |
| `quests.archive` | `quest` |
| `quests.review_submissions` | `quest` |
| `artifacts.view_available` | `artifact` |
| `artifacts.create` | `platform` |
| `artifacts.edit` | `artifact` |
| `artifacts.assign` | `artifact` |
| `artifacts.set_visibility` | `artifact` |
| `promocodes.view` | `promocode` |
| `promocodes.create` | `platform` |
| `promocodes.edit` | `promocode` |
| `promocodes.revoke` | `promocode` |
| `promocodes.view_redemptions` | `promocode` |
| `access.view_assignments` | `platform`, `member` |
| `access.grant_delegable` | `platform` |
| `access.revoke_delegated` | `platform` |
| `audit.view` | `platform`, `member`, `report`, `quest`, `event`, `artifact`, `promocode` |
| `system.settings.manage` | `platform` |
| `system.owner_transfer` | `platform` |

Для `scope_mode='self'` сервер додатково порівнює цільовий `member_id` з власником поточного акаунта. Для `scope_mode='assigned'` перевіряється активне призначення конкретного об'єкта. Для `scope_mode='object'` перевіряється політика видимості конкретного об'єкта. Сам тип scope не замінює ці перевірки.

## 4. Правила побудови role_permissions

Майбутній seed має створювати лише позитивні записи з матриці вище:

- `Так` для загального права на рівні платформи або об'єкта — конкретний `scope_mode` обирається за таблицею нижче.
- `За призначенням` — `scope_mode='assigned'`; без активного призначення доступу немає.
- `Обмежено` — не створювати базовий запис у `role_permissions`. Для адміністративної дії потрібні активне правило allowlist від Owner та окремий делегований grant. Для гостьового перегляду використовується базовий об'єктний дозвіл разом із перевіркою гостьової видимості; це не відкриває весь каталог.
- `members.edit_own`, `history.view_own`, `contributions.view_own` — `scope_mode='self'`.
- `members.view_public`, `members.view_operational`, `members.edit_operational`, `members.suspend`, `members.restore`, `members.close`, `ranks.assign`, `ranks.correct_history`, `contributions.record`, `contributions.correct`, `moderation.apply_limited_action` — об'єктний scope `member`; додаткові правила визначають self/assigned/authorized target.
- Перегляд доступних квестів, подій та артефактів — `scope_mode='object'`, з обов'язковою перевіркою опублікованості та рівня видимості; для Guest додатково обов'язкова явна гостьова видимість.
- `events.create`, `quests.create`, `artifacts.create` використовують `scope_type='platform'`, оскільки об'єкта ще не існує на момент створення. Для Moderator ці права не додаються до `role_permissions`: потрібні allowlist Owner і окремий grant. Права на вже створений об'єкт мають окремий object scope.
- Дозволи керування конкретними квестами, подіями, артефактами та скаргами для Moderator — `scope_mode='assigned'`.
- Адміністративні базові права Owner/Administrator застосовуються лише до дозволених об'єктів та операцій. Критичні дії мають окремий workflow подвійного підтвердження.
- Для `system.owner_transfer` не створювати активний запис `role_permissions` до окремого затвердження процедури.

## 5. Делегування та чутливі поля

1. Усі ключі в `permission_catalog` початково мають `is_delegable=0`. Це безпечний стан до заповнення Owner-controlled allowlist.
2. Право Moderator «за призначенням» не означає автоматичного права видавати дозволи іншим користувачам.
3. Administrator може делегувати тільки явно внесені Owner до `permission_delegation_rules` операційні дозволи; строк — стандартно 30 днів, максимум 90 днів.
4. `members.view_operational` та `members.edit_operational` не включають ігровий номер телефону, дату вступу, секрети автентифікації чи інші приватні поля.
5. Ігровий номер телефону та дата вступу не доступні Moderator або Administrator лише через роль. Будь-який виняток потребує окремого вузького дозволу, обґрунтованої мети та аудиту.
6. `audit.view` не дає права змінювати або видаляти журнал аудиту.
7. Наявність `promocodes.view_redemptions` не дозволяє показувати зайві персональні дані про використання промокоду.

## 6. Рішення, які залишаються відкритими

Ця чернетка навмисно не вирішує політичні питання замість власника платформи:

1. **Безстрокове блокування:** окремого ключа `members.suspend_indefinite` ще немає. Його додавання та точний перелік осіб, які можуть ініціювати/підтверджувати таку дію, потребують окремого погодження. До того часу безстрокове блокування не реалізовувати.
2. **Передача Owner:** `system.owner_transfer` заблокований до визначення другого допустимого підтверджувача та recovery-процедури. Не припускати, що один Owner може сам підтвердити передачу.
3. **Приватні поля:** каталог не містить окремого ключа для доступу до ігрового номера телефону чи дати вступу. Не створювати такий доступ як частину seed.
4. **Allowlist Administrator:** перелік делегованих операційних дозволів має бути окремо визначений Owner. Поки він порожній, делегування Administrator вимкнене.
5. **Підтвердження критичних дій:** для закриття акаунта, безстрокового блокування, призначення/зняття Administrator і передачі Owner сервер має перевіряти двох різних уповноважених осіб. Матриця ролей не замінює політику, яка визначає, хто саме може бути підтверджувачем кожної дії.

## 7. Контроль кількості та межі поточного кроку

- У вихідному каталозі на цій гілці фактично **49 permission keys**.
- У цій чернетці кожен із 49 ключів має рядок у матриці та запис допустимого scope.
- Створення подій/квестів/артефактів для Moderator переведено з помилкового `assigned` у окреме делегування platform-scope; за замовчуванням вимкнено.
- Гостьовий перегляд подій/квестів/артефактів оформлено як object-scope із явною перевіркою гостьової видимості.
- Новий ключ для безстрокового блокування не додавався, бо це потребує окремого погодження.
- Цей документ — proposal для рев'ю, не остаточний seed SQL.
- Не змінювалися `0001_identity_core.sql`, Worker, D1, Firebase, CI, production `main`.
- Не створювалися remote resources і не виконувалося розгортання.

**Наступний технічний крок після затвердження матриці:** сформувати SQL seed із цих таблиць, перевірити кількість ключів і role rows автоматичним тестом, а потім прогнати DDL + seed на чистій локальній D1.
