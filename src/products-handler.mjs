import { totalsByStatusClass } from './summary-builder.mjs';
import { jsonResponse } from './json-response.mjs';

const OVERVIEW_WINDOW_MS = 24 * 60 * 60 * 1000;

// Alimenta os cartões de produto do topo: sempre as últimas 24h, independente do período escolhido.
export async function handleProductsRequest({ products, repository, now = new Date() }) {
  try {
    const rows = await repository.getProductOverviewRows(new Date(now.getTime() - OVERVIEW_WINDOW_MS));
    return jsonResponse({ products: products.map((product) => productOverview(product, rows)) }, 200);
  } catch (error) {
    console.error('Falha ao consultar os produtos', error);
    return jsonResponse({ error: 'Não foi possível consultar os produtos' }, 500);
  }
}

function productOverview({ id, name, host, title }, { lastCollections, statusRows }) {
  const lastCollection = lastCollections.find((row) => row.productId === id);
  return {
    id,
    name,
    host,
    title,
    lastCollectedAt: lastCollection?.lastCollectedAt ?? null,
    ...totalsByStatusClass(statusRows.filter((row) => row.productId === id)),
  };
}
