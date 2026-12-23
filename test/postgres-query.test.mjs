import { test } from 'node:test';
import assert from 'node:assert/strict';
import { postgresPoolOptions } from '../src/postgres-query.mjs';

test('sem DATABASE_URL falha com mensagem clara', () => {
  assert.throws(() => postgresPoolOptions({}), /DATABASE_URL não configurada/);
});

test('sslmode da URL não descarta a CA informada', () => {
  const options = postgresPoolOptions({
    databaseUrl: 'postgresql://user:se%40nha@host.test:6543/postgres?sslmode=require',
    caCertificate: 'CERTIFICADO',
  });
  assert.equal(options.connectionString, 'postgresql://user:se%40nha@host.test:6543/postgres');
  assert.deepEqual(options.ssl, { ca: 'CERTIFICADO' });
});

test('sem CA própria o TLS continua verificado pelas autoridades públicas', () => {
  assert.equal(postgresPoolOptions({ databaseUrl: 'postgresql://user@host.test/db' }).ssl, true);
});
