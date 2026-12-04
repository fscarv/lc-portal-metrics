export function computeIncrements({ previous, current }) {
  if (previous === null) {
    return { restartDetected: false, increments: mapValues(current.totals, () => 0) };
  }

  const restartDetected = current.uptimeSeconds < previous.uptimeSeconds;
  const increments = mapValues(current.totals, (total, key) =>
    restartDetected ? total : incrementSince(previous.totals.get(key), total),
  );
  return { restartDetected, increments };
}

function incrementSince(previousTotal, currentTotal) {
  // Contador menor que o anterior só acontece se ele foi zerado entre as leituras.
  if (previousTotal === undefined || currentTotal < previousTotal) return currentTotal;
  return currentTotal - previousTotal;
}

function mapValues(source, transform) {
  return new Map([...source].map(([key, value]) => [key, transform(value, key)]));
}
