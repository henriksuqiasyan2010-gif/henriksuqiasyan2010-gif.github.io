// Кнопка Copy и телефон, который появляется только по нажатию.
const PHONE = ['+374', '94', '84', '54', '31']; // по частям: целиком номера нет ни в HTML, ни здесь

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // старый способ: для страниц без https и для запрещённого буфера обмена
    const field = document.createElement('textarea');
    field.value = text;
    field.style.cssText = 'position:fixed;opacity:0';
    document.body.append(field);
    field.select();
    const done = document.execCommand('copy');
    field.remove();
    return done;
  }
}

export function setupContact() {
  const status = document.querySelector('[data-contact-status]');

  const button = document.querySelector('[data-copy]');
  let timer = 0;
  button.addEventListener('click', async () => {
    const done = await copy(button.dataset.copy);
    button.focus({ preventScroll: true });
    button.textContent = done ? 'Copied' : 'Select it';
    status.textContent = done ? 'Email copied' : 'Copying is blocked. Select the address and copy it by hand.';
    clearTimeout(timer);
    timer = setTimeout(() => {
      button.textContent = 'Copy';
      status.textContent = '';
    }, 2200);
  });

  document.querySelector('[data-phone-button]').addEventListener('click', () => {
    const link = document.createElement('a');
    link.href = `tel:${PHONE.join('')}`;
    link.textContent = PHONE.join(' ');
    document.querySelector('[data-phone]').replaceChildren(link);
    link.focus({ preventScroll: true });
  });
}
