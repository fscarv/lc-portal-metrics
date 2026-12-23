// Copia para o banco atual (DATABASE_URL) as coletas do Neon (NEON_DATABASE_URL). Só lê do Neon.
import { databaseOptions } from '../src/config.mjs';
import { importHistory } from '../src/import-history.mjs';
import { withPostgresQuery } from '../src/postgres-query.mjs';

const source = { databaseUrl: process.env.NEON_DATABASE_URL };
if (!source.databaseUrl) throw new Error('NEON_DATABASE_URL não configurada');

const importedCount = await withPostgresQuery(source, (runSourceQuery) =>
  withPostgresQuery({ ...databaseOptions(), maxConnections: 1 }, (runTargetQuery) =>
    importHistory({ runSourceQuery, runTargetQuery }),
  ),
);
console.log(`${importedCount} coletas importadas.`);
