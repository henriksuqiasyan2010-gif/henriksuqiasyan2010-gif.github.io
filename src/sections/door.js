// Дверь Inview открывается и закрывается по нажатию.
export function setupDoor() {
  const door = document.querySelector('[data-door]');
  const button = door.querySelector('[data-door-button]');
  const label = door.querySelector('[data-door-label]');
  button.addEventListener('click', () => {
    const open = door.classList.toggle('is-open');
    button.setAttribute('aria-expanded', String(open));
    label.textContent = open ? 'Close the door' : 'Open the door';
  });
}
