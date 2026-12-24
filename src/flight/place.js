// Место на странице. Страница бывает двух высот: с полётом и без него, поэтому
// считаем не от верха, а от первого абзаца About: ниже него всё одинаково.
//
// page — размеры страницы сейчас: on — полёт включён, travel — сколько пикселей
// он занимает, landing — где начинается первый абзац About.

/** Где стоит страница: пиксели от первого абзаца About, null — внутри полёта. */
export const placeOf = (page, scroll) => (page.on && scroll < page.travel ? null : scroll - page.landing);

/** Обратное действие: куда прокрутить. Работает, даже если полёт с тех пор убрали. */
export function scrollFor(page, saved) {
  if (saved === null) return 0;
  const y = page.landing + saved;
  return page.on && y < page.travel ? 0 : Math.max(0, y);
}
