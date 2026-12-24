// Проверяем готовую страницу по правилам из portfolio-brief.md: ссылки,
// навыки, телефон, запрещённые слова. Рисунки вставляет тот же код, что и
// при сборке.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { COLORS, FLIGHT } from '../src/config.js';
import { PHOTOS } from '../src/content/photos.js';
import { CONSTELLATIONS, SMALL_STARS } from '../src/content/skills.js';
import config from '../vite.config.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const files = (dir) =>
  readdirSync(new URL(`../${dir}`, import.meta.url)).flatMap((name) => {
    const path = `${dir}/${name}`;
    return statSync(new URL(`../${path}`, import.meta.url)).isDirectory() ? files(path) : [path];
  });

const drawings = config.plugins.find(({ name }) => name === 'henrik-drawings');
const html = drawings.transformIndexHtml.handler(read('index.html'));
const text = html
  .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/\s+/g, ' ');
const code = files('src').map((file) => [file, read(file)]);

test('все рисунки стоят на странице, меток не осталось', () => {
  const source = read('index.html');
  const marks = [...source.matchAll(/<!-- draw:(\w+)(?: \w+)? -->/g)].map(([, name]) => name);
  const count = (name) => marks.filter((mark) => mark === name).length;
  for (const name of ['signDefs', 'firSymbols', 'signPicture', 'ridge', 'handDetail', 'accuracyDots', 'fieldHills', 'constellations', 'ararat', 'man']) {
    assert.equal(count(name), 1, `рисунок ${name}`);
  }
  assert.equal(count('lantern'), 4, 'четыре фонаря');
  assert.equal(count('icicles'), 4, 'сосульки на каждой границе светлого и тёмного');
  assert.ok(!/<!--\s*draw/.test(html), 'метка написана с ошибкой');
});

test('13 навыков на своих местах, PostgreSQL звездой не сделан', () => {
  const names = (list) => list.map(({ name }) => name);
  assert.deepEqual(names(CONSTELLATIONS[0].skills), ['Python', 'Machine Learning', 'PyTorch', 'MediaPipe']);
  assert.deepEqual(names(CONSTELLATIONS[1].skills), ['Next.js', 'TypeScript', 'Claude Code']);
  assert.deepEqual(names(CONSTELLATIONS[2].skills), ['Team Leadership', 'Volunteer Management', 'Communication']);
  assert.deepEqual(names(SMALL_STARS), ['Videography', 'Data Analysis', 'Startup Development']);
  const stars = [...html.matchAll(/<button type="button" class="star[^>]*>/g)];
  assert.equal(stars.length, 13);
  assert.ok(stars.every(([tag]) => /data-where="[^"]{20,}"/.test(tag)), 'у каждой звезды написано, где навык применялся');
  assert.ok(!stars.some(([tag]) => /postgres/i.test(tag)));
});

test('номера телефона целиком нет ни в HTML, ни в коде', () => {
  const digits = (s) => s.replace(/[\s().+-]/g, '');
  const number = ['374', '94', '84', '54', '31'].join('');
  for (const [file, content] of [['index.html', html], ...code]) {
    assert.ok(!digits(content).includes(number), file);
    assert.ok(!digits(content).includes(number.slice(3)), file);
  }
});

test('ссылки из задания стоят на странице', () => {
  for (const href of [
    'https://henriksuqiasyan2010-gif.github.io/SLT/',
    'https://github.com/henriksuqiasyan2010-gif/SLT',
    'https://inview-frontend-one.vercel.app/',
    'https://github.com/henriksuqiasyan2010-gif',
    'https://www.linkedin.com/in/henrik-suqiasyan-437a74419',
    'mailto:henrik.suqiasyan2010@gmail.com',
  ]) {
    assert.ok(html.includes(`href="${href}"`), href);
  }
});

test('внешние ссылки открываются безопасно, видео идёт без звука', () => {
  for (const [tag] of html.matchAll(/<a\s[^>]*target="_blank"[^>]*>/g)) assert.ok(/rel="noopener/.test(tag), tag);
  assert.ok(/<video\s[^>]*\bmuted\b/.test(html));
});

test('у каждой ссылки внутри страницы есть цель, id не повторяются', () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
  assert.equal(new Set(ids).size, ids.length, `повтор: ${ids.filter((id, i) => ids.indexOf(id) !== i)}`);
  const links = [...html.matchAll(/(?:href|data-href)="#([^"]+)"/g)].map(([, id]) => id);
  for (const id of links) assert.ok(ids.includes(id), `нет #${id}`);
});

test('главные факты на месте, запрещённого нет', () => {
  for (const fact of [
    'I build things that solve real problems',
    '250 American Sign Language signs',
    'About 65% top-1',
    'Python, PyTorch, MediaPipe and ONNX Runtime',
    'School project in a team of five',
    '3rd place out of 11',
    'August 2026',
    'Next.js, TypeScript, Express and PostgreSQL',
    'COP17',
    'October 2026',
    'MedMeet',
    'ISTC Foundation',
    'American University of Armenia',
  ]) {
    assert.ok(text.includes(fact), `нет: ${fact}`);
  }
  assert.ok(!/responsib|testimonial|lorem ipsum/i.test(html));
  // вместе с подписями для читалок, подсказками в полях и текстами в коде
  const visible = html.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, '');
  assert.ok(!/[а-яё]/i.test(visible), 'на странице только английский');
  assert.ok(!/[а-яё]/i.test(JSON.stringify([CONSTELLATIONS, SMALL_STARS, PHOTOS])), 'и в содержании тоже');
  for (const [file, content] of [['index.html', html], ...code]) {
    assert.ok(!/(?:src|href|url)\s*[=(]\s*["']?[^"')]*image\.png/.test(content), `${file} показывает image.png`);
  }
});

test('файлы, на которые ссылается страница, лежат в public', () => {
  const assets = [...html.matchAll(/(?:src|href|poster|content)="(\/[^"#]+\.(?:svg|png|jpg|webp|mp4))"/g)].map(([, path]) => path);
  assert.ok(assets.length >= 5);
  for (const path of [...assets, '/media/flight-still.webp']) assert.ok(existsSync(new URL(`../public${path}`, import.meta.url)), path);
});

test('настройки совпадают там, где их приходится повторять', () => {
  assert.ok(html.includes(`localStorage.getItem('${FLIGHT.storageKey}')`), 'ключ памяти в <head>');
  assert.ok(read('src/styles/flight.css').includes(`height: calc(var(--screen) * ${FLIGHT.scrollScreens + 1})`), 'длина полёта в CSS');
  const tokens = read('src/styles/tokens.css').toLowerCase();
  for (const [name, value] of Object.entries(COLORS)) assert.ok(tokens.includes(`--${name}: ${value.toLowerCase()};`), `${name} ${value}`);
});
