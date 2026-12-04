import { readFile } from 'node:fs/promises';
import { createNeonQuery } from '../src/neon-query.mjs';

const schemaSql = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
const runQuery = createNeonQuery(process.env.DATABASE_URL);

// O driver HTTP do Neon executa um statement por chamada.
const statements = schemaSql
  .split(';')
  .map((statement) => statement.trim())
  .filter(Boolean);

for (const statement of statements) await runQuery(statement, []);
console.log(`Schema aplicado: ${statements.length} comandos.`);
