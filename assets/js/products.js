/**
 * products.js - the products screen: list, debounced search, pagination,
 * create and edit modal, delete confirmation, and the loading, empty and error
 * states that go with each of them.
 */

import { listProducts, searchProducts, addProduct, updateProduct, deleteProduct } from './api.js';
import { can } from './auth.js';
import {
  $,
  el,
  escapeHtml,
  money,
  debounce,
  toast,
  openModal,
  confirmDialog,
  stockBadge
} from './ui.js';

const PAGE_SIZE = 10;

const state = {
  query: '',
  skip: 0,
  total: 0,
  items: [],
  loading: false,
  error: null,
  flashId: null
};

let user = null;
let mount = null;

export function initProducts({ container, currentUser }) {
  user = currentUser;
  mount = container;
  renderShell();
  bindEvents();
  load();
}

/* --------------------------------- markup --------------------------------- */

function renderShell() {
  mount.innerHTML = `
    <div class="flex flex-col gap-4">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-xl font-semibold">Products</h1>
          <p class="text-sm text-slate-500 dark:text-slate-400">Search the catalogue, then add or edit what your role allows.</p>
        </div>
        <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div class="relative">
            <label class="sr-only" for="search">Search products</label>
            <input id="search" type="search" class="input pl-9 sm:w-72" placeholder="Search products…" autocomplete="off" />
            <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true">⌕</span>
          </div>
          <button id="add-product" class="btn-primary" ${can(user, 'createProduct') ? '' : 'disabled title="Your role cannot add products"'} hidden>
            + Add product
          </button>
        </div>
      </div>

      <div id="products-panel" class="card overflow-hidden">
        <div id="products-body"></div>
      </div>

      <div class="flex flex-col items-center justify-between gap-3 sm:flex-row">
        <p id="page-summary" class="text-sm text-slate-500 dark:text-slate-400" aria-live="polite"></p>
        <div class="flex items-center gap-2">
          <button id="prev-page" class="btn-ghost" disabled>Previous</button>
          <span id="page-indicator" class="text-sm text-slate-600 dark:text-slate-300"></span>
          <button id="next-page" class="btn-ghost" disabled>Next</button>
        </div>
      </div>
    </div>
  `;

  const addButton = $('#add-product', mount);
  if (can(user, 'createProduct')) addButton.hidden = false;
}

function bindEvents() {
  const search = $('#search', mount);
  search.addEventListener(
    'input',
    debounce((event) => {
      state.query = event.target.value.trim();
      state.skip = 0;
      load();
    }, 400)
  );

  $('#prev-page', mount).addEventListener('click', () => {
    if (state.skip === 0) return;
    state.skip = Math.max(0, state.skip - PAGE_SIZE);
    load();
  });

  $('#next-page', mount).addEventListener('click', () => {
    if (state.skip + PAGE_SIZE >= state.total) return;
    state.skip += PAGE_SIZE;
    load();
  });

  $('#add-product', mount).addEventListener('click', () => openProductForm());
}

/* --------------------------------- loading -------------------------------- */

async function load() {
  state.loading = true;
  state.error = null;
  renderBody();

  try {
    const data = state.query
      ? await searchProducts(state.query, { limit: PAGE_SIZE, skip: state.skip })
      : await listProducts({ limit: PAGE_SIZE, skip: state.skip });

    state.items = data.products || [];
    state.total = data.total ?? state.items.length;
  } catch (error) {
    state.error = (error && error.message) || 'Could not load products.';
    state.items = [];
    state.total = 0;
  } finally {
    state.loading = false;
    renderBody();
    renderPagination();
  }
}

/* -------------------------------- rendering ------------------------------- */

function renderBody() {
  const body = $('#products-body', mount);
  if (!body) return;

  if (state.loading) {
    body.innerHTML = skeletonTable();
    return;
  }

  if (state.error) {
    body.innerHTML = '';
    body.append(
      el('div', { class: 'flex flex-col items-center gap-3 p-10 text-center' }, [
        el('p', { class: 'text-sm font-medium text-rose-600 dark:text-rose-300', text: state.error }),
        el('button', {
          class: 'btn-primary',
          text: 'Try again',
          onclick: () => load()
        })
      ])
    );
    return;
  }

  if (!state.items.length) {
    body.innerHTML = '';
    body.append(
      el('div', { class: 'flex flex-col items-center gap-2 p-12 text-center' }, [
        el('span', { class: 'text-3xl', 'aria-hidden': 'true', text: '⌕' }),
        el('p', { class: 'font-medium', text: state.query ? 'No products match that search.' : 'No products yet.' }),
        el('p', {
          class: 'text-sm text-slate-500 dark:text-slate-400',
          text: state.query ? 'Try a shorter or different word.' : 'Add the first product to get started.'
        })
      ])
    );
    return;
  }

  body.innerHTML = '';
  body.append(productsTable(state.items));
}

function productsTable(items) {
  const table = el('table', { class: 'min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800' });
  const head = el('thead', { class: 'bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400' });
  head.append(
    el('tr', {}, [
      el('th', { class: 'px-4 py-3 font-semibold', scope: 'col', text: 'Product' }),
      el('th', { class: 'px-4 py-3 font-semibold', scope: 'col', text: 'Category' }),
      el('th', { class: 'px-4 py-3 font-semibold text-right', scope: 'col', text: 'Price' }),
      el('th', { class: 'hidden px-4 py-3 font-semibold sm:table-cell', scope: 'col', text: 'Stock' }),
      el('th', { class: 'hidden px-4 py-3 font-semibold md:table-cell', scope: 'col', text: 'Rating' }),
      el('th', { class: 'px-4 py-3 text-right font-semibold', scope: 'col', text: 'Actions' })
    ])
  );

  const body = el('tbody', { class: 'divide-y divide-slate-100 dark:divide-slate-800' });

  items.forEach((product) => {
    const row = el('tr', {
      class: `align-middle transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 ${state.flashId === product.id ? 'row-flash' : ''}`,
      'data-id': product.id
    });

    row.append(
      el('td', { class: 'px-4 py-3' }, [
        el('div', { class: 'flex items-center gap-3' }, [
          el('img', {
            src: product.thumbnail,
            alt: '',
            loading: 'lazy',
            class: 'h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-slate-700'
          }),
          el('div', { class: 'min-w-0' }, [
            el('p', { class: 'truncate font-medium', text: product.title }),
            el('p', { class: 'truncate text-xs text-slate-500 dark:text-slate-400', text: product.brand || product.category || '' })
          ])
        ])
      ]),
      el('td', { class: 'px-4 py-3 capitalize text-slate-600 dark:text-slate-300', text: (product.category || '').replace(/-/g, ' ') }),
      el('td', { class: 'px-4 py-3 text-right font-medium', text: money(product.price) }),
      el('td', { class: 'hidden px-4 py-3 sm:table-cell' }, [stockBadge(product.stock ?? 0)]),
      el('td', { class: 'hidden px-4 py-3 md:table-cell text-slate-600 dark:text-slate-300', text: product.rating ? `★ ${product.rating.toFixed(1)}` : '—' })
    );

    const actions = el('td', { class: 'px-4 py-3 text-right' });
    const group = el('div', { class: 'inline-flex gap-1' });

    if (can(user, 'editProduct')) {
      group.append(
        el('button', {
          class: 'btn-ghost !px-2 !py-1 text-xs',
          text: 'Edit',
          'aria-label': `Edit ${product.title}`,
          onclick: () => openProductForm(product)
        })
      );
    }
    if (can(user, 'deleteProduct')) {
      group.append(
        el('button', {
          class: 'btn-ghost !px-2 !py-1 text-xs text-rose-600 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/10',
          text: 'Delete',
          'aria-label': `Delete ${product.title}`,
          onclick: () => removeProduct(product)
        })
      );
    }
    if (!can(user, 'editProduct') && !can(user, 'deleteProduct')) {
      group.append(el('span', { class: 'text-xs text-slate-400', text: 'View only' }));
    }

    actions.append(group);
    row.append(actions);
    body.append(row);
  });

  const wrapper = el('div', { class: 'overflow-x-auto' });
  table.append(head, body);
  wrapper.append(table);
  return wrapper;
}

function skeletonTable() {
  const rows = Array.from({ length: 6 })
    .map(
      () => `
      <tr>
        <td class="px-4 py-3"><div class="flex items-center gap-3"><div class="skeleton h-10 w-10"></div><div class="skeleton h-3 w-40"></div></div></td>
        <td class="px-4 py-3"><div class="skeleton h-3 w-20"></div></td>
        <td class="px-4 py-3"><div class="skeleton ml-auto h-3 w-16"></div></td>
        <td class="hidden px-4 py-3 sm:table-cell"><div class="skeleton h-5 w-16"></div></td>
        <td class="hidden px-4 py-3 md:table-cell"><div class="skeleton h-3 w-10"></div></td>
        <td class="px-4 py-3"><div class="skeleton ml-auto h-6 w-24"></div></td>
      </tr>`
    )
    .join('');

  return `<div class="flex items-center gap-2 border-b border-slate-200 px-4 py-3 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
      <span class="loader !h-4 !w-4 !border-2"></span> Loading products…
    </div>
    <div class="overflow-x-auto"><table class="min-w-full"><tbody class="divide-y divide-slate-100 dark:divide-slate-800">${rows}</tbody></table></div>`;
}

function renderPagination() {
  const summary = $('#page-summary', mount);
  const indicator = $('#page-indicator', mount);
  const prev = $('#prev-page', mount);
  const next = $('#next-page', mount);
  if (!summary || !indicator || !prev || !next) return;

  const from = state.total === 0 ? 0 : state.skip + 1;
  const to = Math.min(state.skip + PAGE_SIZE, state.total);
  summary.textContent = state.loading ? 'Loading…' : `Showing ${from}–${to} of ${state.total}${state.query ? ` for “${state.query}”` : ''}`;

  const page = Math.floor(state.skip / PAGE_SIZE) + 1;
  const pages = Math.max(1, Math.ceil(state.total / PAGE_SIZE));
  indicator.textContent = `Page ${page} of ${pages}`;
  prev.disabled = state.skip === 0 || state.loading;
  next.disabled = state.skip + PAGE_SIZE >= state.total || state.loading;
}

/* ------------------------------ create / edit ----------------------------- */

function field(name, label, { type = 'text', value = '', required = false, hint = '', step = null, min = null } = {}) {
  const id = `field-${name}`;
  const wrapper = el('div', {}, [
    el('label', { class: 'label', for: id, text: label }),
    el('input', {
      id,
      name,
      type,
      value,
      required: required ? 'required' : null,
      step: step ?? null,
      min: min ?? null,
      class: 'input',
      autocomplete: 'off'
    })
  ]);
  if (hint) wrapper.append(el('p', { class: 'mt-1 text-xs text-slate-500 dark:text-slate-400', text: hint }));
  return wrapper;
}

function openProductForm(product = null) {
  const isEdit = Boolean(product);
  const form = el('form', { class: 'space-y-4', novalidate: 'novalidate' });

  form.append(
    field('title', 'Title', { value: product?.title ?? '', required: true }),
    el('div', {}, [
      el('label', { class: 'label', for: 'field-description', text: 'Description' }),
      el('textarea', {
        id: 'field-description',
        name: 'description',
        rows: '3',
        class: 'input',
        value: product?.description ?? ''
      })
    ]),
    el('div', { class: 'grid gap-4 sm:grid-cols-2' }, [
      field('price', 'Price (USD)', { type: 'number', step: '0.01', min: '0', value: product?.price ?? '', required: true }),
      field('stock', 'Stock', { type: 'number', min: '0', step: '1', value: product?.stock ?? 0 })
    ]),
    el('div', { class: 'grid gap-4 sm:grid-cols-2' }, [
      field('brand', 'Brand', { value: product?.brand ?? '' }),
      field('category', 'Category', { value: product?.category ?? '' })
    ]),
    field('thumbnail', 'Image URL', { value: product?.thumbnail ?? '', hint: 'Optional. A square image works best.' })
  );

  const errorBox = el('p', { class: 'hidden rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-200' });
  form.append(errorBox);

  const saveButton = el('button', { class: 'btn-primary', type: 'submit' }, [
    el('span', { class: 'loader hidden !h-4 !w-4 !border-2', 'data-spinner': 'true' }),
    el('span', { text: isEdit ? 'Save changes' : 'Create product' })
  ]);

  const footer = el('div', { class: 'mt-6 flex justify-end gap-2' }, [
    el('button', { class: 'btn-ghost', type: 'button', text: 'Cancel', onclick: () => modal.close() }),
    saveButton
  ]);

  const modal = openModal({
    title: isEdit ? 'Edit product' : 'Add product',
    body: form,
    footer
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.add('hidden');

    const data = Object.fromEntries(new FormData(form).entries());
    const title = (data.title || '').trim();
    const price = Number(data.price);
    const stock = Number(data.stock || 0);

    if (title.length < 3) return showFormError('Give the product a title of at least 3 characters.');
    if (!Number.isFinite(price) || price <= 0) return showFormError('Price must be a number greater than zero.');
    if (!Number.isInteger(stock) || stock < 0) return showFormError('Stock must be a whole number, zero or more.');

    const payload = {
      title,
      description: (data.description || '').trim(),
      price,
      stock,
      brand: (data.brand || '').trim(),
      category: (data.category || '').trim(),
      thumbnail: (data.thumbnail || '').trim()
    };

    saveButton.disabled = true;
    saveButton.querySelector('[data-spinner]').classList.remove('hidden');

    try {
      if (isEdit) {
        const updated = await updateProduct(product.id, payload);
        state.flashId = product.id;
        toast(`“${updated.title}” updated.`, 'success');
      } else {
        const created = await addProduct(payload);
        state.flashId = created.id;
        state.skip = 0;
        toast(`“${created.title}” created.`, 'success');
      }
      modal.close();
      await load();
      // The API simulates writes, so a re-read may not include the change.
      // Merge the result locally so the screen matches what was just submitted.
      applyLocalChange(isEdit ? { ...product, ...payload } : { ...payload, id: state.flashId });
    } catch (error) {
      showFormError((error && error.message) || 'Could not save the product.');
    } finally {
      saveButton.disabled = false;
      saveButton.querySelector('[data-spinner]').classList.add('hidden');
    }
  });

  function showFormError(message) {
    errorBox.textContent = message;
    errorBox.classList.remove('hidden');
  }
}

/**
 * DummyJSON only simulates POST/PUT/DELETE, so the next GET returns the
 * original list. To keep the interface honest about what was submitted we
 * patch the current page in memory and label it in the README as a known gap.
 */
function applyLocalChange(product) {
  const index = state.items.findIndex((item) => item.id === product.id);
  if (index >= 0) state.items[index] = { ...state.items[index], ...product };
  else state.items = [product, ...state.items].slice(0, PAGE_SIZE);
  renderBody();
  renderPagination();
}

/* --------------------------------- delete --------------------------------- */

async function removeProduct(product) {
  const confirmed = await confirmDialog({
    title: 'Delete product',
    message: `Delete “${product.title}”? This cannot be undone.`,
    confirmLabel: 'Delete product'
  });
  if (!confirmed) return;

  try {
    await deleteProduct(product.id);
    state.items = state.items.filter((item) => item.id !== product.id);
    state.total = Math.max(0, state.total - 1);
    renderBody();
    renderPagination();
    toast(`“${product.title}” deleted.`, 'success');
  } catch (error) {
    toast((error && error.message) || 'Could not delete the product.', 'error');
  }
}
