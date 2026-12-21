// Preview local da página com dados de exemplo, sem Netlify e sem banco.
// PREVIEW_EMPTY=1 simula o banco ainda sem coletas.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleSummaryRequest } from '../src/summary-handler.mjs';
import { handleProductsRequest } from '../src/products-handler.mjs';
import { PRODUCTS } from '../src/products.mjs';

const PORT = Number(process.env.PORT) || 8788;
const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));
const CONTENT_TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const HOUR_MS = 60 * 60 * 1000;
// Portal: valores de uma leitura real do actuator (heap G1 de ~1,4 GB). LC Pass: ilustrativos.
const SAMPLE_RESOURCES = {
  portal: { cpuUsage: 0.087, memoryUsedBytes: 745_545_728, memoryMaxBytes: 1_468_006_398 },
  lcpass: { cpuUsage: 0.031, memoryUsedBytes: 268_435_456, memoryMaxBytes: 1_073_741_824 },
};
const isEmptyPreview = process.env.PREVIEW_EMPTY === '1';

// Portal: proporções tiradas de uma leitura real do actuator (38,5 h de uptime). LC Pass: ilustrativas.
const PORTAL_ROUTE_TOTALS_PER_HOUR = [
  ['/api/desktop/contratos', '200', 7137], ['/api/desktop/contratos', '400', 0.03],
  ['/api/desktop/abertura-sistema', '200', 677], ['/api/desktop/abertura-sistema', '404', 13],
  ['/autenticacao/login', '200', 25.6], ['/autenticacao/login', '400', 2], ['/autenticacao/login', '404', 0.4],
  ['/api/cobrancasRevendas/gerarCobranca', '200', 5], ['/api/cobrancasRevendas/gerarCobranca', '406', 0.13],
  ['/api/cobrancasRevendas/pagamento/shipay', '200', 1.5], ['/api/cobrancasRevendas/pagamento/shipay', '201', 2.3],
  ['/api/dashboard/acesso', '200', 7.4], ['/api/lc-payment/webhook/notificacao/pix', '200', 0.4],
  ['/api/dashboard/verificarToken', '406', 141], ['/api/contratos/{id}/desbloquear', '406', 0.8],
  ['/api/clientes/{cnpj}', '404', 0.13], ['/api/contratos/{idContrato}', '400', 0.23],
  ['/api/lc-payment/v2/pix-cobranca', '500', 0.1],
];
const LC_PASS_ROUTE_TOTALS_PER_HOUR = [
  ['/api/v1/autorizacao/lcerp', '200', 410], ['/api/v1/autorizacao/lcerp', '401', 0.3],
  ['/api/v1/autorizacao/lcweb', '200', 113], ['/api/v1/autorizacao/lcweb', '400', 0.5],
  ['/api/v1/status', '200', 12], ['/actuator/health', '200', 12],
];
const SAMPLES = {
  portal: { routeTotalsPerHour: PORTAL_ROUTE_TOTALS_PER_HOUR, successPerHour: 14000, clientErrorsPerHour: 180 },
  lcpass: { routeTotalsPerHour: LC_PASS_ROUTE_TOTALS_PER_HOUR, successPerHour: 550, clientErrorsPerHour: 1 },
};

const sampleRepository = {
  async getSummaryRows(productId, since) {
    if (isEmptyPreview) return { lastCollectedAt: null, routeStatusRows: [], statusRows: [], hourlyRows: [] };
    const sample = SAMPLES[productId];
    const hours = Math.max(1, Math.round((Date.now() - since.getTime()) / HOUR_MS));
    const routeStatusRows = sample.routeTotalsPerHour.map(([uri, status, perHour]) => ({
      uri,
      status,
      total: Math.round(perHour * hours),
    }));
    const hourlyRows = sampleHourlyRows(sample, since, hours);
    return { lastCollectedAt: sampleLastCollectedAt(), routeStatusRows, statusRows: sumByStatus(hourlyRows), hourlyRows };
  },

  async getProductOverviewRows(since) {
    if (isEmptyPreview) return { lastCollections: [], statusRows: [] };
    const productIds = Object.keys(SAMPLES);
    const summaries = await Promise.all(productIds.map((productId) => this.getSummaryRows(productId, since)));
    return {
      lastCollections: productIds.map((productId) => ({ productId, lastCollectedAt: sampleLastCollectedAt() })),
      statusRows: summaries.flatMap((summary, index) =>
        summary.statusRows.map((row) => ({ productId: productIds[index], ...row })),
      ),
    };
  },
};

function sampleLastCollectedAt() {
  return new Date(Date.now() - 2 * 60 * 1000).toISOString().slice(0, 19) + 'Z';
}

function sampleHourlyRows({ successPerHour, clientErrorsPerHour }, since, hours) {
  const rows = [];
  for (let index = 1; index <= hours; index++) {
    const time = new Date(since.getTime() + index * HOUR_MS);
    const saoPauloHour = (time.getUTCHours() + 21) % 24;
    const businessLoad = saoPauloHour >= 8 && saoPauloHour <= 18 ? 1 : 0.25;
    const hour = new Date(time.getTime() - 3 * HOUR_MS).toISOString().slice(0, 13) + ':00';
    rows.push({ hour, status: '200', total: Math.round(successPerHour * (businessLoad + (index % 7) * 0.02)) });
    rows.push({ hour, status: '406', total: Math.round(clientErrorsPerHour * (businessLoad + (index % 5) * 0.05)) });
    if (index % 9 === 0) rows.push({ hour, status: '500', total: 2 + (index % 4) });
  }
  return rows;
}

function sumByStatus(hourlyRows) {
  const totals = new Map();
  for (const { status, total } of hourlyRows) totals.set(status, (totals.get(status) ?? 0) + total);
  return [...totals].map(([status, total]) => ({ status, total }));
}

function handleApiRequest(url) {
  if (url.pathname === '/api/products') {
    return handleProductsRequest({ products: PRODUCTS, repository: sampleRepository });
  }
  if (url.pathname === '/api/summary') {
    return handleSummaryRequest(new Request(url), {
      repository: sampleRepository,
      readResources: async (product) => (isEmptyPreview ? null : SAMPLE_RESOURCES[product.id]),
    });
  }
  return null;
}

createServer(async (request, response) => {
  const url = new URL(request.url, `http://localhost:${PORT}`);
  const apiResponse = await handleApiRequest(url);
  if (apiResponse) {
    response.writeHead(apiResponse.status, Object.fromEntries(apiResponse.headers));
    response.end(await apiResponse.text());
    return;
  }

  const relativePath = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  const filePath = normalize(join(PUBLIC_DIR, relativePath));
  if (!filePath.startsWith(normalize(PUBLIC_DIR))) {
    response.writeHead(403).end();
    return;
  }
  try {
    const content = await readFile(filePath);
    response.writeHead(200, { 'Content-Type': CONTENT_TYPES[extname(filePath)] ?? 'application/octet-stream' });
    response.end(content);
  } catch {
    response.writeHead(404).end('Não encontrado');
  }
}).listen(PORT, () => console.log(`Preview em http://localhost:${PORT}`));
