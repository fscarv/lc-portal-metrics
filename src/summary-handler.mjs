import { buildSummary } from './summary-builder.mjs';
import { resolvePeriodStart, InvalidPeriodError } from './period.mjs';
import { DEFAULT_PRODUCT_ID, findProduct } from './products.mjs';
import { jsonResponse } from './json-response.mjs';

const DEFAULT_PERIOD = '24h';

export async function handleSummaryRequest(request, { repository, readResources = async () => null, now = new Date() }) {
  const searchParams = new URL(request.url).searchParams;
  const period = searchParams.get('period') || DEFAULT_PERIOD;
  const product = findProduct(searchParams.get('product') || DEFAULT_PRODUCT_ID);
  if (!product) return jsonResponse({ error: 'Produto inválido' }, 400);

  let since;
  try {
    since = resolvePeriodStart(period, now);
  } catch (error) {
    if (error instanceof InvalidPeriodError) return jsonResponse({ error: 'Período inválido' }, 400);
    throw error;
  }

  try {
    const [rows, resources] = await Promise.all([
      repository.getSummaryRows(product.id, since),
      readResourcesSafely(readResources, product),
    ]);
    return jsonResponse({ product: product.id, period, ...buildSummary(rows, product.routeGroups), resources }, 200);
  } catch (error) {
    // O detalhe pode conter dados da conexão: fica só no log da função.
    console.error('Falha ao consultar o resumo', error);
    return jsonResponse({ error: 'Não foi possível consultar as métricas' }, 500);
  }
}

// Actuator fora do ar não deve derrubar o resumo de acessos, que vem do banco.
async function readResourcesSafely(readResources, product) {
  try {
    return await readResources(product);
  } catch (error) {
    console.error(`Falha ao ler CPU e memória do actuator de ${product.id}`, error);
    return null;
  }
}
