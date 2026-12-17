// Lido ao vivo a cada consulta: CPU e memória são instantâneos, não somam por período.
export async function readResourceUsage(actuatorClient) {
  const [cpuUsage, heapMemory] = await Promise.all([
    actuatorClient.getProcessCpuUsage(),
    actuatorClient.getHeapMemory(),
  ]);
  return {
    cpuUsage,
    memoryUsedBytes: heapMemory.usedBytes,
    memoryMaxBytes: heapMemory.maxBytes,
  };
}
