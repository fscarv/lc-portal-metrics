export const DEFAULT_ACTUATOR_BASE_URL = 'https://portal-api.lcsistemas.com.br/help/admin/actuator';

export function actuatorBaseUrl() {
  return process.env.ACTUATOR_BASE_URL || DEFAULT_ACTUATOR_BASE_URL;
}
