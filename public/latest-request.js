// Uma resposta lenta de um período anterior não pode sobrescrever a do período escolhido depois.
export function createLatestRequestTracker() {
  let latestId = 0;
  return {
    begin: () => ++latestId,
    isLatest: (requestId) => requestId === latestId,
  };
}
