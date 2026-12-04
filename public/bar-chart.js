const SVG_NS = 'http://www.w3.org/2000/svg';
const CHART_HEIGHT = 220;
const MARGIN = { top: 12, right: 8, bottom: 24, left: 48 };
const MAX_BAR_WIDTH = 24;
const SEGMENT_GAP = 2;
const CORNER_RADIUS = 4;
const TARGET_TICK_COUNT = 4;
const MIN_LABEL_SPACING = 44;

const fullNumber = new Intl.NumberFormat('pt-BR');
const compactNumber = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });

/**
 * Colunas empilhadas. series: [{ key, label, color }] (color = nome da variável CSS);
 * buckets: [{ label, tooltipTitle, [series.key]: number }].
 */
export function renderBarChart(container, { buckets, series, tooltip, emptyText }) {
  container.replaceChildren();
  if (buckets.length === 0) {
    container.append(element('p', 'chart-empty', emptyText));
    return;
  }

  const width = Math.max(container.clientWidth, 320);
  const plotWidth = width - MARGIN.left - MARGIN.right;
  const plotHeight = CHART_HEIGHT - MARGIN.top - MARGIN.bottom;
  const maxTotal = Math.max(...buckets.map((bucket) => stackTotal(bucket, series)));
  const ticks = niceTicks(maxTotal);
  const yMax = ticks.at(-1);
  const yOf = (value) => MARGIN.top + plotHeight - (value / yMax) * plotHeight;

  const slotWidth = plotWidth / buckets.length;
  const barWidth = Math.min(MAX_BAR_WIDTH, Math.max(slotWidth - SEGMENT_GAP, 1));
  const labelEvery = Math.ceil(MIN_LABEL_SPACING / slotWidth);
  const useCompactTicks = yMax >= 10_000;

  const svg = svgElement('svg', { viewBox: `0 0 ${width} ${CHART_HEIGHT}`, role: 'img' });
  svg.setAttribute('aria-label', series.map((item) => item.label).join(', '));

  for (const tick of ticks) {
    const y = yOf(tick);
    svg.append(svgElement('line', { class: tick === 0 ? 'baseline' : 'gridline', x1: MARGIN.left, x2: width - MARGIN.right, y1: y, y2: y }));
    const label = svgElement('text', { class: 'axis-label', x: MARGIN.left - 8, y: y + 4, 'text-anchor': 'end' });
    label.textContent = useCompactTicks ? compactNumber.format(tick) : fullNumber.format(tick);
    svg.append(label);
  }

  buckets.forEach((bucket, index) => {
    const slotX = MARGIN.left + index * slotWidth;
    const barX = slotX + (slotWidth - barWidth) / 2;
    const column = svgElement('g', { class: 'column' });
    appendStack(column, { bucket, series, barX, barWidth, yOf });

    const hitArea = svgElement('rect', { class: 'hit-area', x: slotX, y: MARGIN.top, width: slotWidth, height: plotHeight, tabindex: 0 });
    hitArea.setAttribute('aria-label', `${bucket.tooltipTitle}: ${series.map((item) => `${item.label} ${fullNumber.format(bucket[item.key])}`).join(', ')}`);
    const show = (event) => {
      column.classList.add('active');
      tooltip.show(event, bucket, series);
    };
    const hide = () => {
      column.classList.remove('active');
      tooltip.hide();
    };
    hitArea.addEventListener('pointermove', show);
    hitArea.addEventListener('focus', show);
    hitArea.addEventListener('pointerleave', hide);
    hitArea.addEventListener('blur', hide);
    column.append(hitArea);
    svg.append(column);

    if (index % labelEvery === 0) {
      const label = svgElement('text', { class: 'axis-label', x: slotX + slotWidth / 2, y: CHART_HEIGHT - 6, 'text-anchor': 'middle' });
      label.textContent = bucket.label;
      svg.append(label);
    }
  });

  container.append(svg);
  if (series.length > 1) container.append(legend(series));
}

function appendStack(column, { bucket, series, barX, barWidth, yOf }) {
  const visibleSeries = series.filter((item) => bucket[item.key] > 0);
  let runningTotal = 0;
  visibleSeries.forEach((item, index) => {
    const bottom = yOf(runningTotal);
    runningTotal += bucket[item.key];
    const isTop = index === visibleSeries.length - 1;
    // A folga de 2px fica embaixo de cada segmento que não encosta na linha de base.
    const segmentBottom = index === 0 ? bottom : bottom - SEGMENT_GAP;
    const segmentTop = Math.min(yOf(runningTotal), segmentBottom - 1);
    column.append(svgElement('path', {
      class: 'bar-segment',
      d: barPath(barX, segmentTop, barWidth, segmentBottom - segmentTop, isTop),
      fill: `var(${item.color})`,
    }));
  });
}

function barPath(x, y, width, height, roundTop) {
  const radius = roundTop ? Math.min(CORNER_RADIUS, width / 2, height) : 0;
  return [
    `M${x},${y + height}`,
    `V${y + radius}`,
    radius ? `Q${x},${y} ${x + radius},${y}` : '',
    `H${x + width - radius}`,
    radius ? `Q${x + width},${y} ${x + width},${y + radius}` : '',
    `V${y + height}`,
    'Z',
  ].join(' ');
}

function niceTicks(maxValue) {
  if (maxValue <= 0) return [0, 1];
  const roughStep = maxValue / TARGET_TICK_COUNT;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const step = [1, 2, 5, 10].map((factor) => factor * magnitude).find((candidate) => candidate >= roughStep);
  const ticks = [];
  for (let value = 0; value < maxValue + step; value += step) ticks.push(value);
  return ticks;
}

function stackTotal(bucket, series) {
  return series.reduce((sum, item) => sum + bucket[item.key], 0);
}

function legend(series) {
  const container = element('div', 'legend');
  for (const item of series) {
    const entry = element('span', 'legend-item');
    const swatch = element('span', 'legend-swatch');
    swatch.style.background = `var(${item.color})`;
    entry.append(swatch, document.createTextNode(item.label));
    container.append(entry);
  }
  return container;
}

export function createTooltip(tooltipElement) {
  return {
    show(event, bucket, series) {
      const title = element('div', 'tooltip-title', bucket.tooltipTitle);
      const rows = series.map((item) => {
        const row = element('div', 'tooltip-row');
        const key = element('span', 'tooltip-key');
        key.style.background = `var(${item.color})`;
        row.append(key, element('span', 'tooltip-value', fullNumber.format(bucket[item.key])), element('span', 'tooltip-series', item.label));
        return row;
      });
      tooltipElement.replaceChildren(title, ...rows);
      tooltipElement.hidden = false;
      position(tooltipElement, event);
    },
    hide() {
      tooltipElement.hidden = true;
    },
  };
}

function position(tooltipElement, event) {
  const anchor = event.type === 'focus' ? event.target.getBoundingClientRect() : { left: event.clientX, top: event.clientY };
  const offset = 12;
  const left = Math.min(anchor.left + offset, window.innerWidth - tooltipElement.offsetWidth - offset);
  tooltipElement.style.left = `${Math.max(offset, left)}px`;
  tooltipElement.style.top = `${Math.max(offset, anchor.top - tooltipElement.offsetHeight - offset)}px`;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svgElement(tag, attributes) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}
