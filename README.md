# TopChef: статическая версия сайта (GitHub Pages)

Это **готовая выгрузка** сайта из Laravel-проекта (ветка `dev`). Страницы здесь руками не правят:
изменения вносят в ветке `dev`, затем выгружают заново (`npm run export` в папке Laravel-проекта).

- `index.html`, `menu.html`, `promo.html`, `services.html`, `jobs.html`, `privacy.html`, `agreement.html`: русская версия
- `en/index.html`, `en/menu.html`, `en/promo.html`, `en/services.html`, `en/jobs.html`, `en/privacy.html`, `en/agreement.html`: английская версия всех страниц
- `404.html`: страница ошибки (на github.io использует путь `/topchef/`)
- заявки отправляются через Formspree (на GitHub Pages нет PHP): заявки сохраняются в личном кабинете сервиса и дублируются на email
  - endpoint задаётся в `script.js` в константе `FORM_ENDPOINT` (замените `xxxxxxxx` на код вашей формы)
- `npm run sitemap`: обновить `sitemap.xml`; `npm run site:open` / `site:close`: открыть или закрыть сайт для поисковиков
