# NOVATEAMQQ — NOVA Universe

Легкий статичний сайт для GitHub Pages.  
Лише HTML + CSS + JS. Без збірки, без фреймворків.

## Структура

```
novateamqq-site/
├── index.html              ← головна
├── style.css
├── script.js
├── galaxy-map.html         ← жива галактична мапа гравців
├── ranks/
│   ├── 01-iskra.html
│   ├── 02-zirochka.html
│   ├── 03-kometa.html
│   ├── 04-zirka.html
│   ├── 05-meteor.html
│   ├── 06-suzirya.html
│   ├── 07-suputnyk.html
│   ├── 08-planeta.html
│   ├── 09-sonce.html
│   └── 10-kosmos.html
└── assets/
    ├── nova-hero.jpg
    └── nova-sunrise-world.png
```

## Як подивитися локально

1. Відкрий папку `novateamqq-site`
2. Подвійний клік по `index.html` (Chrome / Firefox / Edge)

## Як залити на GitHub Pages

1. Створи новий репозиторій на github.com (наприклад `novateamqq`)
2. Завантаж **вміст** цієї папки в корінь репозиторію  
   (не саму папку `novateamqq-site`, а файли всередині)
3. Settings → Pages → Source: **Deploy from a branch**
4. Branch: `main` → folder: `/ (root)` → Save
5. Через 1–2 хвилини сайт буде за адресою:  
   `https://github.com/novateamqq/nova/`

### Зручні інструменти

- **VS Code** — редагувати код
- **GitHub Desktop** — заливати зміни без командного рядка

## Особливості

- Ранги — окремі легкі сторінки (lazy за своєю природою)
- Canvas-анімації запускаються тільки на сторінці рангу
- Підтримка `prefers-reduced-motion`
- Мобільне меню + адаптив
