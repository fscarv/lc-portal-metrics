import { createActuatorClient } from '../../src/actuator-client.mjs';
import { createMetricsRepository } from '../../src/metrics-repository.mjs';
import { createNeonQuery } from '../../src/neon-query.mjs';
import { runCollection } from '../../src/run-collection.mjs';
import { actuatorBaseUrl } from '../../src/config.mjs';

export default async () => {
  try {
    const result = await runCollection({
      actuatorClient: createActuatorClient({ baseUrl: actuatorBaseUrl() }),
      repository: createMetricsRepository(createNeonQuery(process.env.DATABASE_URL)),
    });
    console.log('Coleta gravada', result);
  } catch (error) {
    console.error('Coleta abortada; a próxima cobre o intervalo.', error);
    throw error;
  }
};

export const config = { schedule: '*/5 * * * *' };
