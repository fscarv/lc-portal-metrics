export const TRACKED_ROUTE_GROUPS = [
  {
    id: 'contracts',
    title: 'Contratos',
    routes: [
      { uri: '/api/desktop/abertura-sistema', label: 'Abertura de sistema' },
      { uri: '/api/desktop/contratos', label: 'Desktop login' },
      { uri: '/api/desktop/desktop-login-log', label: 'Desktop login log' },
    ],
  },
  {
    id: 'portal',
    title: 'Portal',
    routes: [
      { uri: '/autenticacao/login', label: 'Login' },
      { uri: '/api/revendas/faturas/segunda-via', label: '2ª via — listagem' },
      { uri: '/api/revendas/faturas/reemissao', label: '2ª via — Cora' },
      { uri: '/api/lc-payment/reemitir-fatura', label: '2ª via — LC Pay' },
    ],
  },
  {
    id: 'other',
    title: 'Outras rotas relevantes',
    routes: [
      { uri: '/api/lc-payment/webhook/notificacao/pix', label: 'Webhook Pix LC Pay' },
      { uri: '/api/cobrancasRevendas/pagamento/shipay', label: 'Pagamento Shipay' },
      { uri: '/api/dashboard/acesso', label: 'Acesso ao dashboard' },
      { uri: '/api/cobrancasRevendas/gerarCobranca', label: 'Geração de cobrança' },
    ],
  },
];

const TRACKED_URIS = new Set(
  TRACKED_ROUTE_GROUPS.flatMap((group) => group.routes.map((route) => route.uri)),
);

const FIRST_ERROR_STATUS = 400;

export function isTrackedUri(uri) {
  return TRACKED_URIS.has(uri);
}

export function isErrorStatus(status) {
  return Number(status) >= FIRST_ERROR_STATUS;
}
