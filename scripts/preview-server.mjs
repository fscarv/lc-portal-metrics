// Preview local da página com dados de exemplo, sem Netlify e sem banco.
// PREVIEW_EMPTY=1 simula o banco ainda sem coletas.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleSummaryRequest } from '../src/summary-handler.mjs';

const PORT = Number(process.env.PORT) || 8788;
const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));
const CONTENT_TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const HOUR_MS = 60 * 60 * 1000;
// Valores de uma leitura real do actuator (heap G1 de ~1,4 GB).
const SAMPLE_RESOURCES = { cpuUsage: 0.087, memoryUsedBytes: 745_545_728, memoryMaxBytes: 1_468_006_398 };

// Proporções tiradas de uma leitura real do actuator (38,5 h de uptime).
const SAMPLE_ROUTE_TOTALS_PER_HOUR = [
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

const sampleRepository = {
  async getSummaryRows(since) {
    if (process.env.PREVIEW_EMPTY === '1') {
      return { lastCollectedAt: null, routeStatusRows: [], statusRows: [], hourlyRows: [] };
    }
    const hours = Math.max(1, Math.round((Date.now() - since.getTime()) / HOUR_MS));
    const routeStatusRows = SAMPLE_ROUTE_TOTALS_PER_HOUR.map(([uri, status, perHour]) => ({
      uri,
      status,
      total: Math.round(perHour * hours),
    }));
    const hourlyRows = sampleHourlyRows(since, hours);
    return {
      lastCollectedAt: new Date(Date.now() - 2 * 60 * 1000).toISOString().slice(0, 19) + 'Z',
      routeStatusRows,
      statusRows: sumByStatus(hourlyRows),
      hourlyRows,
    };
  },
};

function sampleHourlyRows(since, hours) {
  const rows = [];
  for (let index = 1; index <= hours; index++) {
    const time = new Date(since.getTime() + index * HOUR_MS);
    const saoPauloHour = (time.getUTCHours() + 21) % 24;
    const businessLoad = saoPauloHour >= 8 && saoPauloHour <= 18 ? 1 : 0.25;
    const hour = new Date(time.getTime() - 3 * HOUR_MS).toISOString().slice(0, 13) + ':00';
    rows.push({ hour, status: '200', total: Math.round(14000 * businessLoad + (index % 7) * 300) });
    rows.push({ hour, status: '406', total: Math.round(180 * businessLoad + (index % 5) * 9) });
    if (index % 9 === 0) rows.push({ hour, status: '500', total: 2 + (index % 4) });
  }
  return rows;
}

function sumByStatus(hourlyRows) {
  const totals = new Map();
  for (const { status, total } of hourlyRows) totals.set(status, (totals.get(status) ?? 0) + total);
  return [...totals].map(([status, total]) => ({ status, total }));
}

createServer(async (request, response) => {
  const url = new URL(request.url, `http://localhost:${PORT}`);
  if (url.pathname === '/api/summary') {
    const summaryResponse = await handleSummaryRequest(new Request(url), {
      repository: sampleRepository,
      readResources: async () => (process.env.PREVIEW_EMPTY === '1' ? null : SAMPLE_RESOURCES),
    });
    response.writeHead(summaryResponse.status, Object.fromEntries(summaryResponse.headers));
    response.end(await summaryResponse.text());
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
