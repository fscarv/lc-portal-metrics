import { buildSummary } from './summary-builder.mjs';
import { resolvePeriodStart, InvalidPeriodError } from './period.mjs';

const DEFAULT_PERIOD = '24h';

export async function handleSummaryRequest(request, { repository, readResources = async () => null, now = new Date() }) {
  const period = new URL(request.url).searchParams.get('period') || DEFAULT_PERIOD;

  let since;
  try {
    since = resolvePeriodStart(period, now);
  } catch (error) {
    if (error instanceof InvalidPeriodError) return jsonResponse({ error: 'Período inválido' }, 400);
    throw error;
  }

  try {
    const [rows, resources] = await Promise.all([repository.getSummaryRows(since), readResourcesSafely(readResources)]);
    return jsonResponse({ period, ...buildSummary(rows), resources }, 200);
  } catch (error) {
    // O detalhe pode conter dados da conexão: fica só no log da função.
    console.error('Falha ao consultar o resumo', error);
    return jsonResponse({ error: 'Não foi possível consultar as métricas' }, 500);
  }
}

// Actuator fora do ar não deve derrubar o resumo de acessos, que vem do banco.
async function readResourcesSafely(readResources) {
  try {
    return await readResources();
  } catch (error) {
    console.error('Falha ao ler CPU e memória do actuator', error);
    return null;
  }
}

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
