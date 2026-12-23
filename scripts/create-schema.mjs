import { readFile } from 'node:fs/promises';
import { databaseOptions } from '../src/config.mjs';
import { withPostgresQuery } from '../src/postgres-query.mjs';

const schemaSql = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');

await withPostgresQuery(databaseOptions(), (runQuery) => runQuery(schemaSql));
console.log('Schema aplicado.');
