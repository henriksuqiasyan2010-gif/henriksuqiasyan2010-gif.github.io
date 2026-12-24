import { defineConfig } from 'vite';
import { constellations } from './src/drawings/constellations.js';
import { icicles } from './src/drawings/edges.js';
import { accuracyDots, fieldHills } from './src/drawings/field.js';
import { firSymbols } from './src/drawings/fir.js';
import { handDetail } from './src/drawings/hand.js';
import { lantern } from './src/drawings/lanterns.js';
import { ararat, man, stars } from './src/drawings/night.js';
import { ridge } from './src/drawings/ridge.js';
import { signDefs, signPicture } from './src/drawings/sign.js';

// Рисунки собираются из кода и вставляются в HTML при сборке на место
// комментариев <!-- draw:имя --> или <!-- draw:имя вариант -->.
const drawings = {
  accuracyDots,
  ararat,
  constellations,
  fieldHills,
  firSymbols,
  handDetail,
  icicles,
  lantern,
  man,
  ridge,
  signDefs,
  signPicture,
  stars,
};

const drawingsPlugin = {
  name: 'henrik-drawings',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html.replace(/<!-- draw:(\w+)(?: (\w+))? -->/g, (_, name, variant) => {
        if (!drawings[name]) throw new Error(`Нет рисунка с именем «${name}»`);
        return drawings[name](variant);
      }),
  },
};

// Соцсетям нужен полный адрес картинки. При публикации он известен: на GitHub
// его задаёт .github/workflows/pages.yml, на Vercel — сам Vercel. Локально
// остаётся короткий путь.
const site = process.env.SITE_HOST || process.env.VERCEL_PROJECT_PRODUCTION_URL;
if (process.env.VERCEL && !site) throw new Error('Нет адреса сайта: включите на Vercel системные переменные (System Environment Variables)');
const addressPlugin = {
  name: 'henrik-address',
  transformIndexHtml: (html) =>
    site
      ? {
          html: html.replace('content="/media/share.jpg"', `content="https://${site}/media/share.jpg"`),
          tags: [
            { tag: 'link', attrs: { rel: 'canonical', href: `https://${site}/` }, injectTo: 'head' },
            { tag: 'meta', attrs: { property: 'og:url', content: `https://${site}/` }, injectTo: 'head' },
          ],
        }
      : html,
};

export default defineConfig({
  plugins: [drawingsPlugin, addressPlugin],
  build: { target: 'es2022', chunkSizeWarningLimit: 700 },
});
