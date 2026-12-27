# NOVA NEXT — проєкт схеми D1 для авторизації

**Статус:** технічний проєкт для перевірки; не є міграцією та не застосовувався до D1.  
**Дата:** 2026-12-27  
**Гілка:** nova-next/phase-1-cloudflare-poc-2026-12-27  
**Передумови:** погоджені документи access-control-model.md та permission-catalog-and-delegation.md.

## 1. Результат аудиту чинної схеми

Поточна міграція 0001 створює accounts і account_permissions. Друга таблиця містить лише account_id, permission_key, is_active і granted_at. Вона не може повноцінно підтримати погоджену політику, оскільки не зберігає scope, строк дії, делегатора, причину, відкликання та окремі події аудиту.

Цей проєкт не пропонує видаляти або переписувати міграцію 0001. Наступна реалізація має бути окремою міграцією 0002 після затвердження DDL, правил сумісності та тестів. Стару account_permissions не можна паралельно трактувати як чинне джерело дозволів після переходу на новий resolver.

## 2. Рекомендований набір таблиць

| Таблиця | Призначення |
|---|---|
| permission_catalog | Канонічний перелік permission keys та їхні властивості |
| permission_scope_rules | Допустимі типи scope для кожного дозволу |
| role_permissions | Базові дозволи п'яти ролей |
| permission_delegation_rules | Allowlist делегування, який контролює Owner |
| permission_grants | Індивідуальні scoped-дозволи з терміном дії |
| access_audit_log | Незмінна історія змін доступу та критичних рішень |
| critical_action_requests | Запити на критичні дії, які потребують двох підтверджень |
| critical_action_approvals | Підтвердження від різних уповноважених акаунтів |

Окрема таблиця permission_scopes не потрібна: scope є частиною конкретного призначення права. Допустимі типи scope описує permission_scope_rules. Самі цільові об'єкти (квест, подія, скарга тощо) належать до своїх предметних таблиць, а не дублюються в таблиці доступу.

## 3. Чернетка DDL

Нижче — проєкт SQL для SQLite / Cloudflare D1. Це не готова міграція: перед застосуванням треба виконати перевірку всіх CHECK, індексів, тригерів, порядку створення таблиць і тестів на чистій локальній D1.

~~~sql
PRAGMA foreign_keys = ON;

CREATE TABLE permission_catalog (
  permission_key TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  is_sensitive INTEGER NOT NULL DEFAULT 0
    CHECK (is_sensitive IN (0, 1)),
  is_delegable INTEGER NOT NULL DEFAULT 0
    CHECK (is_delegable IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE permission_scope_rules (
  permission_key TEXT NOT NULL
    REFERENCES permission_catalog(permission_key) ON DELETE RESTRICT,
  scope_type TEXT NOT NULL
    CHECK (scope_type IN (
      'platform', 'member', 'report', 'quest',
      'event', 'artifact', 'promocode'
    )),
  PRIMARY KEY (permission_key, scope_type)
);

CREATE TABLE role_permissions (
  role TEXT NOT NULL
    CHECK (role IN ('guest', 'member', 'moderator', 'administrator', 'owner')),
  permission_key TEXT NOT NULL
    REFERENCES permission_catalog(permission_key) ON DELETE RESTRICT,
  scope_mode TEXT NOT NULL
    CHECK (scope_mode IN ('platform', 'self', 'assigned', 'object')),
  PRIMARY KEY (role, permission_key)
);

CREATE TABLE permission_delegation_rules (
  grantor_role TEXT NOT NULL
    CHECK (grantor_role IN ('administrator', 'owner')),
  permission_key TEXT NOT NULL
    REFERENCES permission_catalog(permission_key) ON DELETE RESTRICT,
  scope_type TEXT NOT NULL,
  max_duration_days INTEGER NOT NULL
    CHECK (max_duration_days BETWEEN 1 AND 90),
  is_enabled INTEGER NOT NULL DEFAULT 1
    CHECK (is_enabled IN (0, 1)),
  updated_by_account_id TEXT NOT NULL
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (grantor_role, permission_key, scope_type),
  FOREIGN KEY (permission_key, scope_type)
    REFERENCES permission_scope_rules(permission_key, scope_type)
    ON DELETE RESTRICT
);

CREATE TABLE permission_grants (
  grant_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  permission_key TEXT NOT NULL
    REFERENCES permission_catalog(permission_key) ON DELETE RESTRICT,
  scope_type TEXT NOT NULL,
  scope_id TEXT,
  granted_by_account_id TEXT NOT NULL
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  granted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  revoked_by_account_id TEXT
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  created_from TEXT,
  CHECK (expires_at > granted_at),
  CHECK (
    (scope_type = 'platform' AND scope_id IS NULL)
    OR
    (scope_type <> 'platform' AND scope_id IS NOT NULL AND length(trim(scope_id)) > 0)
  ),
  CHECK (
    (revoked_at IS NULL AND revoked_by_account_id IS NULL)
    OR
    (revoked_at IS NOT NULL AND revoked_by_account_id IS NOT NULL)
  ),
  FOREIGN KEY (permission_key, scope_type)
    REFERENCES permission_scope_rules(permission_key, scope_type)
    ON DELETE RESTRICT
);

CREATE INDEX idx_permission_grants_account_permission
  ON permission_grants(account_id, permission_key);

CREATE INDEX idx_permission_grants_expiry
  ON permission_grants(expires_at)
  WHERE revoked_at IS NULL;

CREATE TABLE access_audit_log (
  audit_id TEXT PRIMARY KEY,
  actor_account_id TEXT
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL,
  subject_account_id TEXT
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  permission_key TEXT
    REFERENCES permission_catalog(permission_key) ON DELETE RESTRICT,
  grant_id TEXT
    REFERENCES permission_grants(grant_id) ON DELETE RESTRICT,
  scope_type TEXT,
  scope_id TEXT,
  reason TEXT,
  metadata_json TEXT
    CHECK (metadata_json IS NULL OR json_valid(metadata_json)),
  occurred_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX idx_access_audit_subject_time
  ON access_audit_log(subject_account_id, occurred_at);

CREATE INDEX idx_access_audit_actor_time
  ON access_audit_log(actor_account_id, occurred_at);

CREATE TABLE critical_action_requests (
  request_id TEXT PRIMARY KEY,
  action_key TEXT NOT NULL,
  requested_by_account_id TEXT NOT NULL
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  target_account_id TEXT
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  target_type TEXT,
  target_id TEXT,
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  payload_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'executed', 'expired', 'cancelled')),
  required_approvals INTEGER NOT NULL DEFAULT 2
    CHECK (required_approvals >= 2),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  executed_at TEXT
);

CREATE INDEX idx_critical_action_requests_status_expiry
  ON critical_action_requests(status, expires_at);

CREATE TABLE critical_action_approvals (
  request_id TEXT NOT NULL
    REFERENCES critical_action_requests(request_id) ON DELETE RESTRICT,
  approver_account_id TEXT NOT NULL
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  decision TEXT NOT NULL
    CHECK (decision IN ('approved', 'rejected')),
  reason TEXT,
  decided_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (request_id, approver_account_id)
);

CREATE INDEX idx_critical_approvals_account
  ON critical_action_approvals(approver_account_id, decided_at);
~~~

## 4. Важливі правила, які не можна покладати лише на SQL

1. Усі запити до permission_grants мають враховувати account_status = active, expires_at > поточний UTC-час і revoked_at IS NULL. Статус акаунта перевіряється до будь-якого дозволу.
2. Для scope_type = platform scope_id обов'язково NULL; для решти типів scope_id обов'язковий. Сервер додатково перевіряє, що об'єкт існує і належить очікуваному типу. Через поліморфний scope_id звичайний FK на предметну таблицю тут неможливий.
3. Значення scope_mode у role_permissions має трактуватися resolver-ом: platform — повноваження в межах платформи; self — лише власний об'єкт; assigned — лише об'єкти, призначені цьому акаунту; object — лише конкретний об'єкт, для якого маршрут і предметна політика підтвердили доступ.
4. Administrator може делегувати лише якщо існує активне правило permission_delegation_rules для його ролі, permission key і scope type. Додатково сервер перевіряє is_delegable, право делегатора, звуження scope та ліміт 30/90 днів. Owner може керувати allowlist, але не обходити аудит.
5. Повторне делегування заборонене за замовчуванням. Отримане делеговане право саме по собі не робить користувача делегатором.
6. Повторні однакові grants не повинні давати додаткових можливостей. Resolver об'єднує придатні дозволи, а UI показує окремі джерела доступу. Видачу дубліката слід відхиляти на рівні сервісу або повертати наявне активне призначення.
7. Критичну дію можна виконати лише після двох підтверджень від різних активних і уповноважених акаунтів. Усі підтвердження, відхилення, скасування та виконання аудіюються. Перед виконанням сервер повторно перевіряє статус акаунтів, повноваження, термін запиту та незмінність payload_hash.
8. Клієнт не визначає action_key, target, required_approvals, статус запиту або payload_hash як довірені значення. Їх формує сервер із дозволеної операції.
9. Журнал аудиту має бути append-only на рівні API; для додаткового захисту передбачити тригери, що відхиляють UPDATE і DELETE. Адміністративні інструменти не повинні мати звичайної функції редагування чи очищення журналу.
10. У metadata_json не можна записувати токени, секрети, повні приватні поля або надлишкові персональні дані.

## 5. Важливі уточнення до моделі

### 5.1 Тимчасове та безстрокове блокування

Погоджена політика дає Moderator обмеження до 24 годин, а безстрокове блокування вимагає подвійного підтвердження. Поточний каталог містить members.suspend із загальним описом «тимчасове блокування», але не має окремого ключа для безстрокового блокування. Перед реалізацією треба або додати окремий ключ після погодження, або заборонити безстрокове блокування в першій версії. Не можна непомітно трактувати members.suspend як дозвіл на обидва типи санкцій.

### 5.2 Подвійне підтвердження

Таблиці зберігають запит і окремі рішення підтверджувачів, але не визначають самі, хто має право підтверджувати кожен тип дії. Це має бути серверна політика за action_key. Потрібно також визначити, чи може ініціатор бути одним із двох підтверджувачів. Рекомендація: так, якщо він сам має право на цю дію; друге підтвердження обов'язково має надійти від іншого активного акаунта з відповідним правом. Для передачі Owner потрібне окреме правило допустимого другого підтверджувача та аварійного відновлення.

### 5.3 Каталог і базова матриця

DDL навмисно не містить INSERT-даних. Перед міграцією потрібно сформувати й перевірити повний seed для всіх permission keys і всіх п'яти ролей. У каталозі є права, що мають різні scope та умови приватності; їх не можна механічно призначати всій ролі без конкретної політики. Особливо треба узгодити рядки «за призначенням» і «обмежено» з явними записами матриці та delegation allowlist.

### 5.4 Незмінність аудиту

Тригери UPDATE/DELETE для access_audit_log треба додати до міграції. Однак вони захищають від звичайних SQL-змін, а не від власника D1 або повного видалення бази. Для сильнішої гарантії в майбутньому потрібне зовнішнє резервне копіювання журналу або окреме сховище.

## 6. Послідовність реалізації після затвердження

1. Закрити уточнення з розділу 5, не розширюючи дозволи мовчки.
2. Підготувати повний seed permission_catalog, permission_scope_rules і role_permissions.
3. Перевірити DDL та seed на чистій локальній D1; додати негативні тести на порушення FK, CHECK, строків, scope та унікальності підтверджень.
4. Додати тести на статус suspended/closed, self-grant, звуження scope, заборону повторного делегування, expiry, revoke, дві різні особи та повторну перевірку перед виконанням критичної дії.
5. Лише після проходження перевірок створити окрему міграцію 0002 та серверний permission resolver.
6. Не підключати production дані, не створювати remote D1 і не виконувати deploy у межах цього етапу.

## 7. Підсумок

Рекомендована структура розділяє каталог дозволів, базові права ролей, політику делегування, індивідуальні scoped grants, аудит і подвійне підтвердження. Вона сумісна з поточним напрямом PoC, але ще потребує узгодження seed-матриці та двох політик із розділу 5.

**Жодна таблиця з цього документа ще не створена в D1. Код Worker, міграція 0001 і production main не змінювалися.**
