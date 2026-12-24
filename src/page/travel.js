// Перемещение по странице: меню, кнопки, «назад» в браузере и перезагрузка.
//
// Полёт занимает 2,5 экрана, и страница бывает двух высот: с ним и без него.
// Поэтому место запоминаем не от верха страницы, а от первого абзаца About
// (flight.place и flight.goTo): всё, что ниже, в обоих случаях одинаково.

/** Вспышка снежного света: под ней прыжок через полёт не заметен. */
async function flash(change) {
  const sheet = document.querySelector('[data-flash]');
  const fade = (from, to, duration) => {
    const animation = sheet.animate({ opacity: [from, to] }, { duration, easing: 'ease-in-out', fill: 'forwards' });
    // подстраховка: если вкладку свернули, анимация может не закончиться
    return Promise.race([animation.finished, new Promise((done) => setTimeout(done, duration + 200))]);
  };
  await fade(0, 1, 160);
  change();
  await fade(1, 0, 420);
}

export function setupTravel(flight) {
  let rest = 0; // таймер: прокрутка остановилась
  let going = ''; // раздел, к которому страница сейчас едет
  const savePlace = () => {
    clearTimeout(rest);
    going = '';
    history.replaceState({ y: flight.place() }, '');
  };

  /** Страница уже стоит на этом разделе или едет к нему. */
  const isThere = (id, target) => {
    if (going === id) return true;
    if (id === 'top') return window.scrollY < 2;
    const menu = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    return Math.abs(target.getBoundingClientRect().top - menu) < 3;
  };

  function visit(id) {
    const target = document.getElementById(id);
    if (!target) return;
    // повторное нажатие на тот же пункт не должно засорять кнопку «назад»
    const address = id === 'top' ? '' : `#${id}`;
    if (location.hash !== address || !isThere(id, target)) {
      savePlace();
      history.pushState(null, '', address || location.pathname + location.search);
    }
    going = id;

    const land = (behavior) => {
      if (id === 'top') window.scrollTo({ top: 0, behavior });
      else target.scrollIntoView({ behavior });
      target.focus({ preventScroll: true });
    };
    const insideFlight = flight.isOn() && (id === 'top' || window.scrollY < flight.travel());
    if (!insideFlight) {
      land(flight.calm() ? 'instant' : 'smooth');
      return;
    }
    flash(() => {
      flight.close();
      land('instant');
    });
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[href^="#"]');
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    visit(link.hash.slice(1));
  });
  flight.onSkip(() => visit('about'));

  // Кнопка «назад» и перезагрузка возвращают на то же место. Место запоминаем,
  // как только прокрутка остановилась: во время закрытия страницы уже поздно,
  // Chrome такую запись не сохраняет.
  window.addEventListener(
    'scroll',
    () => {
      clearTimeout(rest);
      rest = setTimeout(savePlace, 160);
    },
    { passive: true },
  );
  history.scrollRestoration = 'manual';
  const toHash = () => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  const restore = () => {
    if (history.state) flight.goTo(history.state.y);
    else if (location.hash) toHash();
    else window.scrollTo({ top: 0, behavior: 'instant' });
  };
  window.addEventListener('popstate', restore);

  // При открытии страницы: сначала сразу, потом ещё раз, когда загрузился
  // шрифт (с ним меняется высота текста). Если человек уже начал листать,
  // второй раз не трогаем.
  if (!history.state && !location.hash) return;
  let touched = false;
  const stopIt = () => (touched = true);
  for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.addEventListener(type, stopIt, { once: true, passive: true });
  const saved = history.state;
  restore();
  document.fonts.ready.then(() => {
    if (touched) return;
    if (saved) flight.goTo(saved.y);
    else toHash();
  });
}
