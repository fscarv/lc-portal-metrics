export const ACTUATOR_KEY_HEADER = 'X-Actuator-Key';
const PEM_CERTIFICATE = /-----BEGIN CERTIFICATE-----(.+?)-----END CERTIFICATE-----/gs;

export class MissingConfigurationError extends Error {
  constructor(variableName) {
    super(`${variableName} não configurada`);
    this.name = 'MissingConfigurationError';
  }
}

export function actuatorClientOptions(product, environment = process.env) {
  const { defaultBaseUrl, baseUrlVariable, keyVariable } = product.actuator;
  const baseUrl = environment[baseUrlVariable] || defaultBaseUrl;
  if (!keyVariable) return { baseUrl, headers: {} };

  const key = environment[keyVariable];
  if (!key) throw new MissingConfigurationError(keyVariable);
  return { baseUrl, headers: { [ACTUATOR_KEY_HEADER]: key } };
}

export function databaseOptions(environment = process.env) {
  return { databaseUrl: environment.DATABASE_URL, caCertificate: restorePemLines(environment.DATABASE_CA_CERT) };
}

// O campo de variáveis da Netlify pode juntar o PEM em uma linha, e o Node ignora em silêncio um PEM assim.
function restorePemLines(pem) {
  return pem?.replace(PEM_CERTIFICATE, (_, body) => {
    const base64 = body.replace(/\\[rn]|\s/g, '');
    return ['-----BEGIN CERTIFICATE-----', ...base64.match(/.{1,64}/g), '-----END CERTIFICATE-----', ''].join('\n');
  });
}
