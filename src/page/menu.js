// Отмечает в меню раздел, который сейчас на экране.
export function setupMenu() {
  const links = new Map([...document.querySelectorAll('.menu__links a')].map((link) => [link.hash.slice(1), link]));
  const onScreen = new Set();
  const watcher = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) onScreen.add(target.id);
        else onScreen.delete(target.id);
      }
      // на границе видны сразу два раздела: отмечаем нижний, к которому пришли
      const current = [...links.keys()].filter((id) => onScreen.has(id)).at(-1);
      for (const [id, link] of links) {
        if (id === current) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
    },
    // узкая полоса чуть выше середины экрана
    { rootMargin: '-42% 0px -57% 0px' },
  );
  for (const id of links.keys()) watcher.observe(document.getElementById(id));
}
