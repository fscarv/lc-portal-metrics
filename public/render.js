const number = new Intl.NumberFormat('pt-BR');

export function renderKpis(container, summary) {
  const totalRequests = summary.hourly.reduce(
    (sum, point) => sum + point.success + point.clientError + point.serverError,
    0,
  );
  container.replaceChildren(
    kpi('Acessos no período', totalRequests, '--series-requests'),
    kpi('Erros 4xx', summary.errors.clientErrorTotal, '--series-client-error'),
    kpi('Erros 5xx', summary.errors.serverErrorTotal, '--series-server-error'),
  );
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
  const card = element('div', 'kpi');
  const labelRow = element('div', 'kpi-label');
  const key = element('span', 'kpi-key');
  key.style.background = `var(${colorVariable})`;
  labelRow.append(key, document.createTextNode(label));
  card.append(labelRow, element('div', 'kpi-value', number.format(value)));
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
