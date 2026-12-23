import { renderBarChart, createTooltip } from './bar-chart.js';
import { renderKpis, renderGroups, renderErrors, renderProductTabs } from './render.js';
import { buildTimeBuckets } from './time-buckets.js';
import { createLatestRequestTracker } from './latest-request.js';

const REFRESH_OPTIONS_MINUTES = [10, 20, 30];
const DEFAULT_REFRESH_MINUTES = 10;
const REFRESH_STORAGE_KEY = 'refreshMinutes';
const PRODUCT_STORAGE_KEY = 'selectedProduct';
const DEFAULT_PRODUCT_ID = 'portal';
const DEFAULT_PAGE_TITLE = 'Métricas das APIs';
const DEFAULT_PERIOD = '24h';
// A coleta roda a cada 15 min; três ciclos sem gravar indicam coletor parado.
const STALE_COLLECTION_MS = 45 * 60 * 1000;
const DAILY_PERIODS = new Set(['7d', '30d']);

const REQUEST_SERIES = [{ key: 'requests', label: 'Acessos', color: '--series-requests' }];
const ERROR_SERIES = [
  { key: 'clientError', label: 'Erros 4xx', color: '--series-client-error' },
  { key: 'serverError', label: 'Erros 5xx', color: '--series-server-error' },
];

const collectionTimeFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

const state = {
  product: initialProductId(),
  products: [],
  period: DEFAULT_PERIOD,
  refreshMinutes: storedRefreshMinutes(),
  summary: null,
};
let refreshTimer;
const summaryRequests = createLatestRequestTracker();

const tooltip = createTooltip(document.getElementById('tooltip'));
const productBar = document.getElementById('product-bar');
const periodButtons = [...document.querySelectorAll('[data-period]')];
const refreshSelect = document.getElementById('refresh-minutes');

productBar.addEventListener('click', (event) => {
  const tab = event.target.closest('[data-product]');
  if (tab) selectProduct(tab.dataset.product);
});
productBar.addEventListener('keydown', moveTabFocusWithArrows);
window.addEventListener('hashchange', () => {
  const productId = location.hash.slice(1);
  if (productId !== state.product && isKnownProduct(productId)) selectProduct(productId);
});
periodButtons.forEach((button) =>
  button.addEventListener('click', () => {
    state.period = button.dataset.period;
    loadSummary();
  }),
);
refreshSelect.value = String(state.refreshMinutes);
refreshSelect.addEventListener('change', () => {
  state.refreshMinutes = Number(refreshSelect.value);
  localStorage.setItem(REFRESH_STORAGE_KEY, String(state.refreshMinutes));
  scheduleRefresh();
});
document.getElementById('refresh-now').addEventListener('click', refreshAll);
window.addEventListener('resize', debounce(renderCharts, 150));

start();

// Os produtos vêm antes do primeiro resumo para descartar um produto salvo que não existe mais.
async function start() {
  await loadProducts();
  if (state.products.length > 0 && !isKnownProduct(state.product)) state.product = DEFAULT_PRODUCT_ID;
  rememberProduct();
  renderProductBar();
  loadSummary();
}

function refreshAll() {
  loadProducts();
  loadSummary();
}

function selectProduct(productId) {
  if (productId === state.product) return;
  state.product = productId;
  rememberProduct();
  renderProductBar();
  loadSummary();
}

async function loadProducts() {
  try {
    const response = await fetch('/api/products', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    state.products = (await response.json()).products;
    renderProductBar();
  } catch (error) {
    console.error('Falha ao carregar os produtos', error);
  }
}

async function loadSummary() {
  markSelectedPeriod();
  scheduleRefresh();
  const requestId = summaryRequests.begin();
  const query = new URLSearchParams({ product: state.product, period: state.period });
  try {
    const response = await fetch(`/api/summary?${query}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const summary = await response.json();
    if (!summaryRequests.isLatest(requestId)) return;
    state.summary = summary;
    render();
  } catch (error) {
    if (!summaryRequests.isLatest(requestId)) return;
    console.error('Falha ao carregar o resumo', error);
    showStatus('Não foi possível carregar os dados. Nova tentativa na próxima atualização.', true);
  }
}

function render() {
  const { summary } = state;
  renderLastCollection(summary.lastCollectedAt);
  if (summary.lastCollectedAt === null) showStatus('Sem coletas ainda. A primeira aparece em até 15 minutos.', false);
  else hideStatus();

  renderKpis(document.getElementById('kpis'), summary);
  renderCharts();
  renderGroups(document.getElementById('groups'), summary.groups);
  renderErrors(document.getElementById('errors-table'), summary.errors);
}

function renderProductBar() {
  renderProductTabs(productBar, {
    products: state.products,
    selectedProductId: state.product,
    isStale: isCollectionStale,
  });
  const title = state.products.find((product) => product.id === state.product)?.title ?? DEFAULT_PAGE_TITLE;
  document.getElementById('page-title').textContent = title;
  document.title = title;
}

function renderCharts() {
  if (!state.summary) return;
  const isDaily = DAILY_PERIODS.has(state.period);
  const buckets = buildTimeBuckets(state.summary.hourly, state.period).map((bucket) => ({
    ...bucket,
    requests: bucket.success + bucket.clientError + bucket.serverError,
    tooltipTitle: isDaily ? `Dia ${bucket.label}` : `${bucket.key.slice(8, 10)}/${bucket.key.slice(5, 7)} às ${bucket.label}`,
  }));
  document.querySelectorAll('[data-bucket-caption]').forEach((caption) => {
    caption.textContent = isDaily ? 'por dia' : 'por hora';
  });

  const emptyText = 'Sem dados no período.';
  renderBarChart(document.getElementById('requests-chart'), { buckets, series: REQUEST_SERIES, tooltip, emptyText });
  renderBarChart(document.getElementById('errors-chart'), { buckets, series: ERROR_SERIES, tooltip, emptyText });
}

function renderLastCollection(lastCollectedAt) {
  const label = document.getElementById('last-collection');
  if (lastCollectedAt === null) {
    label.textContent = 'Nenhuma coleta registrada.';
    label.classList.remove('stale');
    return;
  }
  const isStale = isCollectionStale(lastCollectedAt);
  label.textContent = `Última coleta: ${collectionTimeFormat.format(new Date(lastCollectedAt))}${isStale ? ' — coleta atrasada' : ''}`;
  label.classList.toggle('stale', isStale);
}

function isCollectionStale(lastCollectedAt) {
  if (lastCollectedAt === null) return true;
  return Date.now() - new Date(lastCollectedAt).getTime() > STALE_COLLECTION_MS;
}

function moveTabFocusWithArrows(event) {
  const steps = { ArrowRight: 1, ArrowLeft: -1 };
  if (!(event.key in steps)) return;
  const tabs = [...productBar.querySelectorAll('[data-product]')];
  const currentIndex = tabs.indexOf(document.activeElement);
  if (currentIndex === -1) return;
  const nextTab = tabs[(currentIndex + steps[event.key] + tabs.length) % tabs.length];
  selectProduct(nextTab.dataset.product);
  productBar.querySelector(`[data-product="${nextTab.dataset.product}"]`).focus();
}

function markSelectedPeriod() {
  periodButtons.forEach((button) => button.setAttribute('aria-checked', String(button.dataset.period === state.period)));
}

function scheduleRefresh() {
  clearInterval(refreshTimer);
  refreshTimer = setInterval(refreshAll, state.refreshMinutes * 60 * 1000);
}

function isKnownProduct(productId) {
  return state.products.some((product) => product.id === productId);
}

function initialProductId() {
  return location.hash.slice(1) || localStorage.getItem(PRODUCT_STORAGE_KEY) || DEFAULT_PRODUCT_ID;
}

function rememberProduct() {
  localStorage.setItem(PRODUCT_STORAGE_KEY, state.product);
  history.replaceState(null, '', `#${state.product}`);
}

function storedRefreshMinutes() {
  const stored = Number(localStorage.getItem(REFRESH_STORAGE_KEY));
  return REFRESH_OPTIONS_MINUTES.includes(stored) ? stored : DEFAULT_REFRESH_MINUTES;
}

function showStatus(message, isError) {
  const status = document.getElementById('status-message');
  status.textContent = message;
  status.classList.toggle('error', isError);
  status.hidden = false;
}

function hideStatus() {
  document.getElementById('status-message').hidden = true;
}

function debounce(callback, waitMs) {
  let timer;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(callback, waitMs);
  };
}
