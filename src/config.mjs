export const ACTUATOR_KEY_HEADER = 'X-Actuator-Key';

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
  return { databaseUrl: environment.DATABASE_URL, caCertificate: environment.DATABASE_CA_CERT };
}
