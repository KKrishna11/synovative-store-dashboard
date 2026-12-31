/**
 * app.js - dashboard bootstrap: session guard, shell, navigation, theme, users.
 */

import { requireSession, can, signOut, ROLE_HOME } from './auth.js';
import { listUsers } from './api.js';
import { initProducts } from './products.js';
import { $, el, applyStoredTheme, toggleTheme, toast, roleBadge } from './ui.js';

applyStoredTheme();

const shell = $('#shell');
const view = $('#view');
const navProducts = $('#nav-products');
const navUsers = $('#nav-users');
const themeToggle = $('#theme-toggle');
const logoutButton = $('#logout');
const userChip = $('#user-chip');
const roleChip = $('#role-chip');

let currentUser = null;

themeToggle.addEventListener('click', () => {
  const dark = toggleTheme();
  themeToggle.setAttribute('aria-pressed', String(dark));
});

logoutButton.addEventListener('click', () => signOut());

navProducts.addEventListener('click', () => showProducts());
navUsers.addEventListener('click', () => showUsers());

boot();

async function boot() {
  try {
    const profile = await requireSession();
    if (!profile) return; // requireSession redirected
    currentUser = profile;

    renderUser();
    shell.classList.remove('invisible');
    showProducts();
  } catch (error) {
    view.innerHTML = '';
    view.append(
      el('div', { class: 'card p-8 text-center' }, [
        el('p', { class: 'font-medium text-rose-600 dark:text-rose-300', text: 'Could not load your profile.' }),
        el('p', { class: 'mt-1 text-sm text-slate-500 dark:text-slate-400', text: (error && error.message) || '' }),
        el('button', { class: 'btn-primary mt-4', text: 'Reload', onclick: () => location.reload() })
      ])
    );
    shell.classList.remove('invisible');
  }
}

function renderUser() {
  const name = [currentUser.firstName, currentUser.lastName].filter(Boolean).join(' ') || currentUser.username;
  userChip.textContent = name;
  roleChip.innerHTML = '';
  roleChip.append(roleBadge(currentUser.role));

  if (currentUser.image) {
    const avatar = $('#avatar');
    avatar.src = currentUser.image;
    avatar.alt = `${name} avatar`;
    avatar.classList.remove('hidden');
  }

  const canViewUsers = can(currentUser, 'viewUsers');
  navUsers.hidden = !canViewUsers;
  const mobileUsers = document.getElementById('nav-users-mobile');
  if (mobileUsers) mobileUsers.classList.toggle('hidden', !canViewUsers);
  if (mobileUsers) mobileUsers.classList.toggle('flex', canViewUsers);

  const hint = $('#role-hint');
  if (hint) hint.textContent = ROLE_HOME[currentUser.role] || ROLE_HOME.user;
}

function setActive(button) {
  [navProducts, navUsers].forEach((item) => {
    const active = item === button;
    item.classList.toggle('bg-brand-600', active);
    item.classList.toggle('text-white', active);
    item.classList.toggle('text-slate-700', !active);
    item.classList.toggle('dark:text-slate-200', !active);
    item.setAttribute('aria-current', active ? 'page' : 'false');
  });
}

function showProducts() {
  setActive(navProducts);
  view.innerHTML = '<div id="products-root"></div>';
  initProducts({ container: $('#products-root'), currentUser });
}

async function showUsers() {
  if (!can(currentUser, 'viewUsers')) {
    toast('Only an admin can view the user list.', 'error');
    return;
  }
  setActive(navUsers);
  view.innerHTML = `
    <div class="flex flex-col gap-4">
      <div>
        <h1 class="text-xl font-semibold">Users</h1>
        <p class="text-sm text-slate-500 dark:text-slate-400">Everyone with access to the store, and the role they hold.</p>
      </div>
      <div class="card overflow-hidden">
        <div id="users-body" class="p-6">
          <div class="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <span class="loader !h-4 !w-4 !border-2"></span> Loading users…
          </div>
        </div>
      </div>
    </div>
  `;

  const body = $('#users-body');
  try {
    const data = await listUsers({ limit: 100 });
    const users = data.users || [];
    body.innerHTML = '';
    body.classList.remove('p-6');
    body.append(usersTable(users));
  } catch (error) {
    body.innerHTML = '';
    body.append(
      el('div', { class: 'flex flex-col items-center gap-3 p-8 text-center' }, [
        el('p', { class: 'text-sm font-medium text-rose-600 dark:text-rose-300', text: (error && error.message) || 'Could not load users.' }),
        el('button', { class: 'btn-primary', text: 'Try again', onclick: () => showUsers() })
      ])
    );
  }
}

function usersTable(users) {
  const table = el('table', { class: 'min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800' });
  table.append(
    el('thead', { class: 'bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400' }, [
      el('tr', {}, [
        el('th', { class: 'px-4 py-3 font-semibold', scope: 'col', text: 'Name' }),
        el('th', { class: 'px-4 py-3 font-semibold', scope: 'col', text: 'Username' }),
        el('th', { class: 'hidden px-4 py-3 font-semibold sm:table-cell', scope: 'col', text: 'Email' }),
        el('th', { class: 'px-4 py-3 font-semibold', scope: 'col', text: 'Role' })
      ])
    ])
  );

  const tbody = el('tbody', { class: 'divide-y divide-slate-100 dark:divide-slate-800' });
  users.forEach((person) => {
    tbody.append(
      el('tr', { class: 'hover:bg-slate-50 dark:hover:bg-slate-800/50' }, [
        el('td', { class: 'px-4 py-3' }, [
          el('div', { class: 'flex items-center gap-3' }, [
            person.image ? el('img', { src: person.image, alt: '', loading: 'lazy', class: 'h-8 w-8 rounded-full border border-slate-200 dark:border-slate-700' }) : null,
            el('span', { class: 'font-medium', text: [person.firstName, person.lastName].filter(Boolean).join(' ') })
          ])
        ]),
        el('td', { class: 'px-4 py-3 text-slate-600 dark:text-slate-300', text: person.username }),
        el('td', { class: 'hidden px-4 py-3 text-slate-600 dark:text-slate-300 sm:table-cell', text: person.email }),
        el('td', { class: 'px-4 py-3' }, [roleBadge(person.role)])
      ])
    );
  });

  table.append(tbody);
  const wrapper = el('div', { class: 'overflow-x-auto' });
  wrapper.append(table);
  return wrapper;
}
