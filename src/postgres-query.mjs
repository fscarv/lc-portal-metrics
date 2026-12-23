import pg from 'pg';

const CONNECTION_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_CONNECTIONS = 4;

export function postgresPoolOptions({ databaseUrl, caCertificate, maxConnections = DEFAULT_MAX_CONNECTIONS }) {
  if (!databaseUrl) throw new Error('DATABASE_URL não configurada');

  // O pg deixa o sslmode da URL sobrescrever a opção `ssl`, o que descartaria a CA informada.
  const connectionUrl = new URL(databaseUrl);
  connectionUrl.searchParams.delete('sslmode');

  return {
    connectionString: connectionUrl.toString(),
    ssl: caCertificate ? { ca: caCertificate } : true,
    max: maxConnections,
    connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
  };
}

// Abre e fecha as conexões a cada uso: entre execuções a função congela e o socket guardado morreria.
export async function withPostgresQuery(options, useQuery) {
  const pool = new pg.Pool(postgresPoolOptions(options));
  pool.on('error', (error) => console.error('Conexão ociosa com o banco caiu', error));
  try {
    return await useQuery(async (text, params) => (await pool.query(text, params)).rows);
  } finally {
    await pool.end();
  }
}
