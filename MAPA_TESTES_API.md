# Mapa de testes da API

Os caminhos e contratos são definidos pelo backend em `../cbpmsp.api`. O cliente frontend está centralizado em `src/services/api/index.ts`; os testes usam `fetch` simulado e não substituem uma verificação de integração contra o backend.

## Endpoints consumidos pelo frontend

| Área | Método e endpoint do backend | Cliente frontend | Cobertura no cliente |
| --- | --- | --- | --- |
| Perfil | `GET /api/v1/me` | `getAppProfile` | Token explícito e validação do DTO |
| Perfil | `PATCH /api/v1/me` | `updateMyProfile` | Método, corpo e resposta |
| Perfil | `PATCH /api/v1/me/preferences` | `patchUserPreferences` | Método, corpo e resposta |
| Unidade do perfil | `GET /api/v1/inventory/locations/units?q=...&page=...&size=...` | `searchProfileUnits` | Busca, paginação e autenticação |
| Localização | `GET /api/v1/inventory/location-entities` | `listInventoryLocationEntities` | Filtros, paginação e resposta |
| Localização | Todas as páginas de `GET /api/v1/inventory/location-entities` | `listAllInventoryLocationEntities` | Ordem, filtros e tamanho das páginas |
| Tipo aprovado | `GET /api/v1/inventory/types?q=...&page=...&size=...` | `listInventoryTypes(..., 'approved')` | Busca e paginação; não envia `approvalStatus` |
| Tipo pendente | `GET /api/v1/inventory/types/requests/pending?page=...&size=...` | `listInventoryTypes(..., 'pending')` | Caminho e paginação dedicados |
| Solicitação de tipo | `POST /api/v1/inventory/types` | `requestInventoryType` | Autenticação, corpo e erros |
| Revisão de tipo | `POST /api/v1/inventory/types/{id}/approve` | `reviewInventoryType(id, 'approve')` | Caminho, método e corpo |
| Revisão de tipo | `POST /api/v1/inventory/types/{id}/reject` | `reviewInventoryType(id, 'reject', note)` | Caminho, método e nota obrigatória |
| Unidades | `GET /api/v1/inventory/items` | `listInventory` | Filtros aceitos e paginação |
| Unidades | Todas as páginas de `GET /api/v1/inventory/items` | `listAllInventory` | Ordem, filtros e tamanho das páginas |
| Unidade | `PATCH /api/v1/inventory/items/{id}` | `updateInventoryItem` | Caminho, método e corpo editável |
| Histórico | Todas as páginas de `GET /api/v1/inventory/items/{id}/history` | `listAllHistory` | Caminho, ordem e paginação |
| Movimentação | `POST /api/v1/inventory/movements` | `createInventoryMovement` | Fluxo coberto pela interface; sem teste direto do caminho no cliente HTTP |

O frontend não chama `GET /api/v1/catalog`, `GET /api/v1/catalog/units`, `GET /api/v1/inventory` sem recurso, `POST /api/v1/inventory/items` nem rotas de aprovação de unidade. Inclusão, baixa e transferência usam movimentações; aprovação/rejeição se aplica a tipos de inventário. O backend também oferece `GET /api/v1/inventory/items/{id}/movements`, que o frontend não consome atualmente.

## Cobertura transversal do cliente HTTP

`src/services/api/index.test.ts` também cobre token e cabeçalhos, ausência/falha da sessão (`401`), mapeamento de erros HTTP, resposta sem JSON, falha de rede, resposta `204`, validação de DTO, cancelamento e paginação.

## Testes de interface por serviço

| Serviço funcional | Componente / fluxo | Cobertura |
| --- | --- | --- |
| Acessibilidade compartilhada | `useDialogAccessibility` | Foco inicial e restaurado, contenção de Tab/Shift+Tab e fechamento por Escape |
| Notificações | `ToastViewport` | Anúncios por tom, fechamento manual e descarte automático |
| Autenticação | `useAuth` e `App` | Restauração de sessão, login, erros, atualização de perfil e logout |
| Perfil | `ProfilePage` e `ProfileUnitSelect` | Seleção de unidade, limite de caracteres, pesquisa, validação e falha ao salvar |
| Inventário | `ItemModal` e `useInventoryForm` | Campos de edição permitidos por perfil, diff de alteração, validação e falha ao salvar |
| Tipos e movimentações | `App` | Revisão de tipo e registro de entrada com API simulada |
| Inventário | `useInventoryQuery` e `InventoryPage` | Filtros, paginação, preferências e carregamento de itens |
| Dashboard | `Dashboard` e `useDashboardInventory` | Métricas, itens recentes, revisão de tipos e permissões |
| Histórico | `HistoryDrawer` e `useHistoryEntries` | Carregamento, erro, vazio e fechamento |
| Exportação | `useInventoryExport` e `ExportModal` | Preparação e exportação CSV/PDF |

Os testes de interface simulam os serviços da API. Para a suíte automatizada e o smoke manual local, consulte o [README do backend](../cbpmsp.api/README.md#run-automated-tests) e [SMOKE_TESTS.md](./SMOKE_TESTS.md).
