const angles = [
  { key: 'front', label: 'Вид спереди', width: 1080, height: 1440 },
  { key: 'diagonal', label: 'Вид по диагонали', width: 1080, height: 1440 },
  { key: 'open', label: 'В расстёгнутом виде', width: 1440, height: 1080 },
  { key: 'model', label: 'На модели', width: 1080, height: 1440 }
];

const fields = {
  materials: 'Материалы',
  size: 'Размер',
  price: 'Цена',
  availability: 'Наличие',
  care: 'Уход'
};

const unknown = 'Уточняется';

function typography(text) {
  return text
    .replace(/(?<![^\s«„(])(а|в|во|да|для|до|за|и|из|к|ко|на|над|не|ни|но|о|об|от|по|под|при|про|с|со|у|через) +(?=\S)/giu, '$1\u00a0')
    .replace(/ (бы|же|ли)(?=[\s.,!?»:]|$)/giu, '\u00a0$1');
}

function imagePath(id, angle, preview = '') {
  return `./assets/${preview}${id}-${angle}.jpg`;
}

function element(tag, { text, ...attributes } = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text) node.textContent = typography(text);
  node.append(...children);
  return node;
}

function arrow(direction = 'right') {
  return element('span', { class: `arrow arrow--${direction}`, 'aria-hidden': 'true' });
}

function productName(name) {
  return name.replaceAll('-', '\u2011');
}

function renderCatalog(products) {
  const catalog = document.querySelector('#catalog');
  catalog.replaceChildren(...products.map(({ id, name, category }) => {
    const img = element('img', {
      src: `./assets/catalog/${id}.jpg`,
      alt: '', width: '1080', height: '1440', loading: 'lazy', decoding: 'async'
    });
    const caption = element('div', { class: 'card-caption' },
      element('h3', { text: productName(name) }),
      element('p', { text: category }),
      arrow('diagonal'));
    return element('article', { class: 'card' },
      element('a', { href: `./item.html?id=${encodeURIComponent(id)}` },
        element('div', { class: 'card-photo' }, img), caption));
  }));
}

function telegramAction(username) {
  const handle = typeof username === 'string' ? username.trim().replace(/^@/, '') : '';
  const className = 'button contact-button';
  if (!/^[a-z][a-z0-9_]{4,31}$/i.test(handle)) {
    return element('button', { class: className, type: 'button', disabled: '', text: 'Контакты уточняются' });
  }
  return element('a', { class: className, href: `https://t.me/${handle}`, text: 'Написать в Telegram' });
}

function contactActions({ telegramUsername, phone } = {}) {
  const actions = [telegramAction(telegramUsername)];
  const number = typeof phone === 'string' ? phone.trim() : '';
  const digits = number.replace(/\D/g, '');
  if (/^\+?[\d\s().-]+$/.test(number) && /^\d{7,15}$/.test(digits)) {
    const dial = number.startsWith('+') ? `+${digits}` : digits;
    actions.push(element('a', { class: 'contact-phone', href: `tel:${dial}`, text: number.replace(/\s+/g, '\u00a0') }));
  }
  return actions;
}

function setupMenu() {
  const toggle = document.querySelector('.menu-toggle');
  const header = toggle.closest('.header');
  const nav = document.querySelector('#primary-nav');
  const mobile = matchMedia('(max-width: 690px)');
  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
  function setOpen(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  }
  toggle.addEventListener('click', () => setOpen(!isOpen()));
  nav.addEventListener('click', event => {
    if (event.target.closest('a') && isOpen()) setOpen(false);
  });
  document.addEventListener('click', event => {
    if (!isOpen() || toggle.contains(event.target) || nav.contains(event.target)) return;
    if (nav.contains(document.activeElement)) toggle.focus({ preventScroll: true });
    setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !isOpen() || event.defaultPrevented) return;
    event.preventDefault();
    setOpen(false);
    toggle.focus({ preventScroll: true });
  });
  mobile.addEventListener('change', () => setOpen(false));
  header.dataset.menuReady = '';
}

function createGallery(product) {
  const id = product.id;
  const gallery = element('section', { class: 'gallery', 'aria-label': 'Фотографии изделия' });
  const mainImage = element('img', { decoding: 'async', fetchpriority: 'high' });
  const zoom = element('button', { class: 'gallery-zoom', type: 'button' }, mainImage,
    element('span', { class: 'zoom-label', 'aria-hidden': 'true' }, arrow('diagonal')));
  const openPhoto = element('img', {});
  const close = element('button', {
    type: 'button', class: 'icon-button photo-close', 'aria-label': 'Закрыть просмотр', text: '✕'
  });
  const previous = element('button', {
    type: 'button', class: 'icon-button photo-previous', 'aria-label': 'Предыдущая фотография'
  }, arrow('left'));
  const next = element('button', {
    type: 'button', class: 'icon-button photo-next', 'aria-label': 'Следующая фотография'
  }, arrow());
  const caption = element('p', { class: 'photo-caption', 'aria-live': 'polite' });
  const dialog = element('dialog', { class: 'photo-dialog', 'aria-label': 'Увеличенная фотография изделия' },
    element('div', { class: 'photo-dialog-inner' }, close, previous, openPhoto, next, caption));
  const thumbnails = angles.map(({ key, label }, index) => {
    const button = element('button', {
      type: 'button', 'aria-label': label, 'aria-pressed': 'false'
    }, element('img', { src: imagePath(id, key, 'previews/'), alt: '', width: '128', height: '128' }));
    button.addEventListener('click', () => select(index));
    return button;
  });

  const status = element('p', { class: 'sr-only', role: 'status' });
  let selected = 0;

  function updateImage(image, angle, path) {
    image.width = angle.width;
    image.height = angle.height;
    image.alt = typography(`${product.name} — ${angle.label.toLowerCase()}`);
    image.src = path;
  }

  function updateDialog() {
    const angle = angles[selected];
    updateImage(openPhoto, angle, imagePath(id, angle.key));
    caption.textContent = typography(`${angle.label} · ${selected + 1} из ${angles.length}`);
  }

  function select(index, announce = true) {
    selected = (index + angles.length) % angles.length;
    const angle = angles[selected];
    const path = selected === 0 ? imagePath(id, angle.key, 'previews/card-') : imagePath(id, angle.key);
    updateImage(mainImage, angle, path);
    zoom.setAttribute('aria-label', `Увеличить фото: ${angle.label.toLowerCase()}`);
    for (const [index, button] of thumbnails.entries()) {
      button.setAttribute('aria-pressed', String(index === selected));
    }
    if (dialog.open) updateDialog();
    else if (announce) status.textContent = typography(angle.label);
  }

  function navigate(event) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    select(selected + (event.key === 'ArrowLeft' ? -1 : 1));
    if (!dialog.open && event.target !== zoom) thumbnails[selected].focus();
  }

  // Touch gestures use horizontal movement only; vertical scrolling and pinch zoom stay native.
  function enableSwipe(surface, photo) {
    let gesture = null;
    let blockClickUntil = 0;
    let timer;
    const reset = () => {
      photo.style.removeProperty('transform');
      photo.style.removeProperty('transition');
    };
    surface.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'touch') return;
      if (!event.isPrimary) {
        gesture = null;
        reset();
        return;
      }
      clearTimeout(timer);
      reset();
      blockClickUntil = 0;
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY,
        time: performance.now(), horizontal: false };
    });
    surface.addEventListener('pointermove', event => {
      if (!gesture || event.pointerId !== gesture.id) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      if (!gesture.horizontal && Math.max(Math.abs(dx), Math.abs(dy)) > 10) {
        if (Math.abs(dx) < Math.abs(dy) * 1.2) {
          gesture = null;
          return;
        }
        gesture.horizontal = true;
      }
      if (gesture.horizontal) {
        photo.style.transform = `translateX(${dx}px)`;
      }
    });
    surface.addEventListener('pointerup', event => {
      if (!gesture || event.pointerId !== gesture.id) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      const elapsed = Math.max(1, performance.now() - gesture.time);
      const horizontal = gesture.horizontal || (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2);
      gesture = null;
      if (!horizontal) return;
      blockClickUntil = performance.now() + 500;
      if (Math.abs(dx) >= 44 || (Math.abs(dx) >= 20 && Math.abs(dx) / elapsed >= .55)) {
        select(selected + (dx < 0 ? 1 : -1));
        reset();
      } else {
        photo.style.transition = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'none' : 'transform 150ms ease-out';
        photo.style.transform = 'translateX(0)';
        timer = setTimeout(reset, 160);
      }
    });
    const cancel = () => {
      gesture = null;
      clearTimeout(timer);
      reset();
    };
    surface.addEventListener('pointercancel', cancel);
    surface.addEventListener('lostpointercapture', event => {
      if (gesture && event.pointerId === gesture.id) cancel();
    });
    surface.addEventListener('click', event => {
      if (performance.now() >= blockClickUntil) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }

  enableSwipe(zoom, mainImage);
  enableSwipe(openPhoto, openPhoto);

  zoom.addEventListener('click', () => {
    updateDialog();
    dialog.showModal();
  });
  close.addEventListener('click', () => dialog.close());
  previous.addEventListener('click', () => select(selected - 1));
  next.addEventListener('click', () => select(selected + 1));
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  gallery.addEventListener('keydown', navigate);
  gallery.append(zoom, element('div', { class: 'thumbnails', role: 'group', 'aria-label': 'Ракурсы' }, ...thumbnails),
    status, dialog);
  select(0, false);
  return gallery;
}

function renderItem(product, contacts) {
  document.title = `${product.name} · Украшения ручной работы`;
  const facts = Object.entries(fields).map(([key, label]) => element('div', {},
    element('dt', { text: label }), element('dd', { text: product[key] || unknown })));
  const heading = element('header', { class: 'item-heading' },
    element('p', { class: 'item-category', text: product.category }),
    element('h1', { id: 'item-title', text: productName(product.name) }));
  const copy = element('div', { class: 'item-copy' },
    element('p', { class: 'item-description', text: product.description }),
    element('dl', { class: 'facts' }, ...facts),
    element('div', { class: 'contact-actions' }, ...contactActions(contacts)),
    element('p', { class: 'photo-note', text: 'Фотографии показывают идею и детали украшения. Готовое изделие может отличаться.' }));
  const detail = element('article', { class: 'item-layout', 'aria-labelledby': 'item-title' },
    heading, createGallery(product), copy);
  document.querySelector('#item').replaceChildren(detail);
}

setupMenu();
const page = document.body.dataset.page;
const region = document.querySelector(page === 'home' ? '#catalog' : '#item');
const status = document.querySelector(page === 'home' ? '#catalog-status' : '#item-status');
status.hidden = false;
status.textContent = page === 'home' ? 'Загружаем коллекцию…' : 'Загружаем изделие…';

try {
  const response = await fetch(new URL('./catalog.json', import.meta.url));
  if (!response.ok) throw new Error('Ошибка загрузки каталога');
  const { products, contacts } = await response.json();
  if (page === 'home') {
    renderCatalog(products);
    document.querySelector('#contact-action').replaceChildren(...contactActions(contacts));
    status.hidden = true;
  } else {
    const id = new URLSearchParams(location.search).get('id');
    const product = products.find(candidate => candidate.id === id);
    if (product) {
      renderItem(product, contacts);
      status.hidden = true;
    } else {
      document.title = 'Изделие не найдено · Украшения ручной работы';
      status.textContent = 'Изделие не найдено. Вернитесь к\u00a0коллекции, чтобы выбрать другое.';
    }
  }
} catch {
  status.textContent = 'Каталог сейчас недоступен. Попробуйте обновить страницу.';
} finally {
  region.setAttribute('aria-busy', 'false');
}
