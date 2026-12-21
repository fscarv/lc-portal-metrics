export const DEFAULT_PRODUCT_ID = 'portal';

export const PRODUCTS = [
  {
    id: 'portal',
    name: 'LC Portal API',
    host: 'portal-api.lcsistemas.com.br',
    title: 'LC Portal — Métricas da API',
    actuator: {
      defaultBaseUrl: 'https://portal-api.lcsistemas.com.br/help/admin/actuator',
      baseUrlVariable: 'ACTUATOR_BASE_URL',
    },
    routeGroups: [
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
    ],
  },
  {
    id: 'lcpass',
    name: 'LC Pass',
    host: 'lcws-api.lcsistemas.com.br',
    title: 'LC Pass — Métricas da API',
    actuator: {
      defaultBaseUrl: 'https://lcws-api.lcsistemas.com.br/actuator',
      baseUrlVariable: 'LCPASS_ACTUATOR_BASE_URL',
      keyVariable: 'LCPASS_ACTUATOR_KEY',
    },
    routeGroups: [
      {
        id: 'authorization',
        title: 'Autorização',
        routes: [
          { uri: '/api/v1/autorizacao/lcerp', label: 'LC ERP — senha do PDV' },
          { uri: '/api/v1/autorizacao/lcweb', label: 'LC WEB — acesso' },
        ],
      },
      {
        id: 'health',
        title: 'Saúde',
        routes: [
          { uri: '/api/v1/status', label: 'Status' },
          { uri: '/actuator/health', label: 'Health check' },
        ],
      },
    ],
  },
];

export function findProduct(productId) {
  return PRODUCTS.find((product) => product.id === productId) ?? null;
}
