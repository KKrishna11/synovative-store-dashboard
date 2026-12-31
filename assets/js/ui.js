/**
 * ui.js - small DOM helpers shared by the login page and the dashboard.
 * No framework, just functions that create and update elements.
 */

export const $ = (selector, scope = document) => scope.querySelector(selector);
export const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => {
    if (key === 'class') node.className = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value !== undefined && value !== null && value !== false) {
      node.setAttribute(key, value === true ? '' : value);
    }
  });
  (Array.isArray(children) ? children : [children]).forEach((child) => {
    if (child === null || child === undefined) return;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  });
  return node;
}

export const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);

export const money = (value) =>
  typeof value === 'number'
    ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)
    : '—';

export const debounce = (fn, wait = 350) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
};

/* --------------------------------- toasts --------------------------------- */

function toastHost() {
  let host = $('#toast-host');
  if (!host) {
    host = el('div', {
      id: 'toast-host',
      class: 'pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4'
    });
    document.body.append(host);
  }
  return host;
}

export function toast(message, type = 'info', timeout = 4000) {
  const palette = {
    info: 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900',
    success: 'bg-emerald-600 text-white',
    error: 'bg-rose-600 text-white'
  };
  const node = el('div', {
    role: 'status',
    'aria-live': 'polite',
    class: `pointer-events-auto max-w-md rounded-lg px-4 py-2 text-sm shadow-lg transition-opacity duration-300 ${palette[type] || palette.info}`,
    text: message
  });
  toastHost().append(node);
  setTimeout(() => {
    node.style.opacity = '0';
    setTimeout(() => node.remove(), 300);
  }, timeout);
}

/* --------------------------------- modal ---------------------------------- */

/**
 * Open a modal dialog. Returns { close } so callers can close it themselves
 * after a successful save. Focus is moved into the panel and returned on close.
 */
export function openModal({ title, body, footer, onClose }) {
  const previouslyFocused = document.activeElement;
  const backdrop = el('div', {
    class: 'modal-backdrop modal-enter fixed inset-0 z-40 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4',
    role: 'presentation'
  });

  const panel = el('div', {
    class: 'modal-panel card max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-b-none rounded-t-2xl p-5 sm:rounded-2xl',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': title
  });

  const header = el('div', { class: 'mb-4 flex items-start justify-between gap-4' }, [
    el('h2', { class: 'text-lg font-semibold', text: title }),
    el('button', {
      class: 'btn-ghost !px-2 !py-1',
      'aria-label': 'Close dialog',
      text: '✕',
      onclick: () => close()
    })
  ]);

  panel.append(header, body);
  if (footer) panel.append(footer);
  backdrop.append(panel);
  document.body.append(backdrop);
  document.body.style.overflow = 'hidden';

  requestAnimationFrame(() => backdrop.classList.remove('modal-enter'));

  function close() {
    backdrop.classList.add('modal-enter');
    document.removeEventListener('keydown', onKeydown);
    setTimeout(() => {
      backdrop.remove();
      document.body.style.overflow = '';
      if (previouslyFocused && previouslyFocused.focus) previouslyFocused.focus();
      if (typeof onClose === 'function') onClose();
    }, 180);
  }

  function onKeydown(event) {
    if (event.key === 'Escape') close();
  }

  document.addEventListener('keydown', onKeydown);
  const firstField = panel.querySelector('input, select, textarea, button');
  if (firstField) firstField.focus();

  return { close, panel };
}

/** A yes/no dialog for destructive actions. Resolves true when confirmed. */
export function confirmDialog({ title, message, confirmLabel = 'Delete', danger = true }) {
  return new Promise((resolve) => {
    const body = el('p', { class: 'text-sm text-slate-600 dark:text-slate-300', text: message });
    const footer = el('div', { class: 'mt-6 flex justify-end gap-2' }, [
      el('button', {
        class: 'btn-ghost',
        text: 'Cancel',
        onclick: () => {
          modal.close();
          resolve(false);
        }
      }),
      el('button', {
        class: danger ? 'btn-danger' : 'btn-primary',
        text: confirmLabel,
        onclick: () => {
          modal.close();
          resolve(true);
        }
      })
    ]);
    const modal = openModal({ title, body, footer, onClose: () => resolve(false) });
  });
}

/* --------------------------------- theme ---------------------------------- */

const THEME_KEY = 'tsd.theme';

export function applyStoredTheme() {
  const stored = localStorage.getItem(THEME_KEY);
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const dark = stored ? stored === 'dark' : prefersDark;
  document.documentElement.classList.toggle('dark', dark);
  return dark;
}

export function toggleTheme() {
  const dark = document.documentElement.classList.toggle('dark');
  localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  return dark;
}

/* -------------------------------- badges ---------------------------------- */

export function roleBadge(role) {
  const styles = {
    admin: 'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-200',
    moderator: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200',
    user: 'bg-slate-100 text-slate-700 dark:bg-slate-700/40 dark:text-slate-200'
  };
  return el('span', {
    class: `badge ${styles[role] || styles.user}`,
    text: role || 'user'
  });
}

export function stockBadge(stock) {
  if (stock <= 0) return el('span', { class: 'badge bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200', text: 'Out of stock' });
  if (stock < 10) return el('span', { class: 'badge bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200', text: `Low · ${stock}` });
  return el('span', { class: 'badge bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200', text: `${stock} in stock` });
}
