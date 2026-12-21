const number = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });
const gigabytes = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const BYTES_PER_GIGABYTE = 1024 ** 3;
const UNAVAILABLE = '—';

export function renderKpis(container, summary) {
  const totalRequests = summary.hourly.reduce(
    (sum, point) => sum + point.success + point.clientError + point.serverError,
    0,
  );
  container.replaceChildren(
    kpi('Acessos no período', totalRequests, '--series-requests'),
    kpi('Erros 4xx', summary.errors.clientErrorTotal, '--series-client-error'),
    kpi('Erros 5xx', summary.errors.serverErrorTotal, '--series-server-error'),
    memoryKpi(summary.resources),
    cpuKpi(summary.resources),
  );
}

function memoryKpi(resources) {
  if (!resources || resources.memoryMaxBytes <= 0) {
    return kpiCard('Uso de memória', UNAVAILABLE, '--series-memory', 'Actuator indisponível');
  }
  const usage = resources.memoryUsedBytes / resources.memoryMaxBytes;
  const detail = `${formatGigabytes(resources.memoryUsedBytes)} de ${formatGigabytes(resources.memoryMaxBytes)} (heap)`;
  return kpiCard('Uso de memória', percent.format(usage), '--series-memory', detail);
}

function cpuKpi(resources) {
  if (!resources) return kpiCard('Uso de CPU', UNAVAILABLE, '--series-cpu', 'Actuator indisponível');
  return kpiCard('Uso de CPU', percent.format(resources.cpuUsage), '--series-cpu', 'Processo da API, agora');
}

function formatGigabytes(bytes) {
  return `${gigabytes.format(bytes / BYTES_PER_GIGABYTE)} GB`;
}

export function renderProductTabs(container, { products, selectedProductId, isStale }) {
  container.replaceChildren(
    ...products.map((product) => {
      const isSelected = product.id === selectedProductId;
      const tab = element('button', 'product-tab');
      tab.type = 'button';
      tab.setAttribute('role', 'tab');
      tab.dataset.product = product.id;
      tab.setAttribute('aria-selected', String(isSelected));
      tab.setAttribute('aria-controls', 'dashboard');
      tab.tabIndex = isSelected ? 0 : -1;

      const stale = isStale(product.lastCollectedAt);
      const dot = element('span', stale ? 'product-dot stale' : 'product-dot');
      dot.title = stale ? 'Coleta atrasada ou ainda sem coletas' : 'Coleta em dia';
      tab.append(dot, element('span', 'product-name', product.name), element('span', 'product-host', product.host), productStats(product));
      return tab;
    }),
  );
}

function productStats(product) {
  const errorTotal = product.clientErrorTotal + product.serverErrorTotal;
  const stats = element('span', 'product-stats', `${number.format(product.requests)} acessos · `);
  const errors = element('span', product.serverErrorTotal > 0 ? 'has-errors' : null, `${number.format(errorTotal)} erros`);
  stats.append(errors, document.createTextNode(' · 24h'));
  return stats;
}

export function renderGroups(container, groups) {
  container.replaceChildren(
    ...groups.map((group) => {
      const section = element('section', 'group');
      section.setAttribute('aria-label', group.title);
      const grid = element('div', 'route-grid');
      grid.append(...group.routes.map(routeCard));
      section.append(element('h2', null, group.title), grid);
      return section;
    }),
  );
}

export function renderErrors(container, errors) {
  const table = element('table');
  const head = element('thead');
  head.append(row([header('Rota'), header('Status', 'number'), header('Quantidade', 'number')]));

  const body = element('tbody');
  if (errors.rows.length === 0) {
    const emptyCell = element('td', 'empty-row', 'Nenhum erro no período.');
    emptyCell.colSpan = 3;
    body.append(row([emptyCell]));
  }
  for (const error of errors.rows) {
    body.append(row([
      element('td', 'uri', error.uri),
      element('td', 'number', error.status),
      element('td', 'number', number.format(error.total)),
    ]));
  }

  table.append(head, body);
  container.replaceChildren(table);
}

function kpi(label, value, colorVariable) {
  return kpiCard(label, number.format(value), colorVariable);
}

function kpiCard(label, formattedValue, colorVariable, detail) {
  const card = element('div', 'kpi');
  const labelRow = element('div', 'kpi-label');
  const key = element('span', 'kpi-key');
  key.style.background = `var(${colorVariable})`;
  labelRow.append(key, document.createTextNode(label));
  card.append(labelRow, element('div', 'kpi-value', formattedValue));
  if (detail) card.append(element('div', 'kpi-detail', detail));
  return card;
}

function routeCard(route) {
  const card = element('article', 'route-card');
  const errorsText = route.errorTotal === 0 ? 'Sem erros' : `${number.format(route.errorTotal)} com erro`;
  const chips = element('div', 'status-chips');
  chips.append(...route.statuses.map(({ status, total }) => element('span', 'status-chip', `${status}: ${number.format(total)}`)));

  card.append(
    element('h3', null, route.label),
    element('div', 'route-uri', route.uri),
    element('div', 'route-total', number.format(route.total)),
    element('div', route.errorTotal === 0 ? 'route-errors' : 'route-errors has-errors', errorsText),
    chips,
  );
  return card;
}

function header(text, className) {
  const cell = element('th', className, text);
  cell.scope = 'col';
  return cell;
}

function row(cells) {
  const tableRow = element('tr');
  tableRow.append(...cells);
  return tableRow;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
