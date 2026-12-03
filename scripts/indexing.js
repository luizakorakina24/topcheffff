/**
 * Открывает / закрывает сайт для поисковиков (статическая версия).
 *   npm run site:open   -> robots.txt: Allow, во всех страницах meta robots: index, follow
 *   npm run site:close  -> robots.txt: Disallow: /, во всех страницах meta robots: noindex, nofollow
 */
const fs = require('fs');
const path = require('path');

const mode = process.argv[2];
if (!['open', 'close'].includes(mode)) {
  console.error('Использование: node scripts/indexing.js open|close');
  process.exit(1);
}

const root = path.join(__dirname, '..');
const BASE = (process.env.APP_PUBLIC_URL || 'https://topchef.ru').replace(/\/$/, '');
const content = mode === 'open' ? 'index, follow' : 'noindex, nofollow';

const robots = mode === 'open'
  ? `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`
  : `User-agent: *\nDisallow: /\n`;
fs.writeFileSync(path.join(root, 'robots.txt'), robots);

let changed = 0;
function walk(dir) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    if (e.isDirectory()) {
      if (!['.git', '.github', 'node_modules', 'picture', 'fonts', 'scripts'].includes(e.name)) walk(path.join(dir, e.name));
    } else if (e.name.endsWith('.html') && e.name !== '404.html') {
      const file = path.join(dir, e.name);
      const html = fs.readFileSync(file, 'utf8');
      const next = html.replace(/<meta name="robots" content="[^"]*">/, `<meta name="robots" content="${content}">`);
      if (next !== html) { fs.writeFileSync(file, next); changed++; }
    }
  });
}
walk(root);

console.log(mode === 'open' ? 'Сайт ОТКРЫТ для индексации' : 'Сайт ЗАКРЫТ от индексации', `(обновлено страниц: ${changed})`);
