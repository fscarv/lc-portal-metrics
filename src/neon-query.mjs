import { neon } from '@neondatabase/serverless';

export function createNeonQuery(databaseUrl) {
  if (!databaseUrl) throw new Error('DATABASE_URL não configurada');
  const sql = neon(databaseUrl);
  return (text, params) => sql.query(text, params);
}
