import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actuatorClientOptions, MissingConfigurationError } from '../src/config.mjs';
import { findProduct } from '../src/products.mjs';

const PORTAL = findProduct('portal');
const LC_PASS = findProduct('lcpass');

test('Portal usa o actuator padrão sem chave', () => {
  assert.deepEqual(actuatorClientOptions(PORTAL, {}), {
    baseUrl: 'https://portal-api.lcsistemas.com.br/help/admin/actuator',
    headers: {},
  });
});

test('variável de ambiente troca o endereço do actuator', () => {
  const options = actuatorClientOptions(PORTAL, { ACTUATOR_BASE_URL: 'http://localhost:8080/actuator' });
  assert.equal(options.baseUrl, 'http://localhost:8080/actuator');
});

test('LC Pass envia a chave no header X-Actuator-Key', () => {
  assert.deepEqual(actuatorClientOptions(LC_PASS, { LCPASS_ACTUATOR_KEY: 'segredo' }), {
    baseUrl: 'https://lcws-api.lcsistemas.com.br/actuator',
    headers: { 'X-Actuator-Key': 'segredo' },
  });
});

test('LC Pass sem chave configurada falha em vez de chamar sem autenticação', () => {
  assert.throws(() => actuatorClientOptions(LC_PASS, {}), MissingConfigurationError);
});
