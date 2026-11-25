# Mapa de testes da API

Os endpoints do frontend estão centralizados em `src/services/api/index.ts`. Como ainda não há módulos separados por domínio, os testes são agrupados por serviço funcional em `src/services/api/index.test.ts`.

## Cobertura por serviço

| Serviço funcional | Endpoint / operação | Função do frontend | Cobertura |
| --- | --- | --- | --- |
| Autenticação e perfil | `GET /api/v1/me` | `getAppProfile` | Coberto: token explícito e DTO retornado |
| Autenticação e perfil | `PATCH /api/v1/me` | `updateMyProfile` | Coberto: método, corpo e resposta |
| Autenticação e perfil | `GET /api/v1/catalog/units` | `searchProfileUnits` | Coberto: consulta, paginação e autenticação |
| Preferências | `PATCH /api/v1/me/preferences` | `patchUserPreferences` | Coberto: método, corpo e resposta |
| Inventário | `GET /api/v1/inventory` | `listInventory` | Coberto: filtros e paginação solicitada |
| Inventário | Todas as páginas de `GET /api/v1/inventory` | `listAllInventory` | Coberto: ordem, filtros e tamanho das páginas |
| Inventário | `GET /api/v1/inventory/location-entities` | `listInventoryLocationEntities` | Coberto: filtros, paginação e resposta |
| Inventário | Todas as páginas de `GET /api/v1/inventory/location-entities` | `listAllInventoryLocationEntities` | Coberto: ordem, filtros e tamanho das páginas |
| Inventário | `POST /api/v1/inventory` | `createInventoryItem` | Coberto: autenticação, corpo e resposta |
| Inventário | `PATCH /api/v1/inventory/{id}` | `updateInventoryItem` | Coberto: método, caminho, corpo e resposta |
| Revisão administrativa | `POST /api/v1/inventory/{id}/approve` | `reviewInventoryItem(id, 'approve')` | Coberto: caminho, método, corpo e resposta |
| Revisão administrativa | `POST /api/v1/inventory/{id}/reject` | `reviewInventoryItem(id, 'reject')` | Coberto: caminho, nota, método e resposta |
| Catálogo | `GET /api/v1/catalog` | `listCatalog` | Coberto: consulta, paginação e resposta |
| Histórico | Todas as páginas de `GET /api/v1/inventory/{id}/history` | `listAllHistory` | Coberto: caminho, ordem e paginação |

## Ordem de implementação

1. Perfil e preferências — implementado.
2. Consultas de inventário e entidades de localização — implementado.
3. Catálogo e histórico — implementado; histórico já tinha cobertura de paginação.
4. Criação, atualização, aprovação e rejeição de itens — implementado.
5. Contratos de erro específicos por endpoint continuam pendentes de definição pelo backend. O contrato comum (`title`, `detail`, `code`, `errors`), o mapeamento dos status HTTP usados pelo cliente, falhas de sessão e falhas de rede estão cobertos.

## Cobertura transversal já existente

Os testes também verificam obtenção da sessão Supabase, cabeçalhos de autenticação, ausência e falha de leitura da sessão (`401`), mapeamento dos status HTTP para `ApiError`, respostas de erro sem JSON, falha de rede, respostas `204` sem corpo, propagação de cancelamento e paginação do inventário e do histórico.

## Testes de interface por serviço

| Serviço funcional | Componente / fluxo | Cobertura |
| --- | --- | --- |
| Acessibilidade compartilhada | `useDialogAccessibility` | Foco inicial e restaurado, contenção de Tab/Shift+Tab e fechamento por Escape (`src/features/shared/useDialogAccessibility.test.tsx`) |
| Notificações | `ToastViewport` | Anúncios acessíveis por tom, fechamento manual e descarte automático (`src/features/shared/ToastViewport.test.tsx`) |
| Autenticação | `useAuth` | Restauração e ausência de sessão, login, falhas, rejeição do perfil pelo backend, cadastro pendente, atualização do perfil e logout (`src/features/auth/useAuth.test.tsx`) |
| Perfil | `ProfilePage` | Preenchimento inicial, seleção de unidade, validação de seleção e erro ao salvar (`src/features/profile/ProfilePage.test.tsx`) |
| Perfil | `ProfileUnitSelect` | Limite de três caracteres, pesquisa, seleção do nome e cancelamento de busca obsoleta (`src/features/profile/ProfileUnitSelect.test.tsx`) |
| Perfil | Navegação e integração da aplicação | Acesso pelo menu, payload de atualização e atualização do nome na navegação (`src/App.test.tsx`) |
| Inventário | `ItemModal` | Carregamento de locais existentes, envio do ID selecionado e erro de carregamento (`src/features/inventory/ItemModal.test.tsx`) |
| Inventário | `useInventoryQuery` | Preferência inicial de EB, filtros, reset de paginação, limpeza, persistência da preferência, erros e cancelamento de consultas obsoletas (`src/features/inventory/useInventoryQuery.test.tsx`) |
| Inventário | `useInventoryForm` | Carregamento e busca paginada do catálogo, locais, validação, payload por perfil, diff de edição, falha ao salvar e cancelamento de busca obsoleta (`src/features/inventory/useInventoryForm.test.tsx`) |
| Inventário | `InventoryPage` | Encaminhamento de busca, status, SGB, EB e localização interna (`src/features/inventory/InventoryPage.test.tsx`) |
| Inventário | `InventoryStatusBadges` | Rótulos de status administrativo, condição, status operacional e valores ausentes (`src/features/inventory/InventoryStatusBadges.test.tsx`) |
| Dashboard | `useDashboardInventory` | Carga ativa/inativa, dados, falhas e cancelamento da consulta (`src/features/dashboard/useDashboardInventory.test.tsx`) |
| Dashboard | `Dashboard` | Carregamento, métricas, itens recentes, ações administrativas, permissões por perfil e estados vazios (`src/features/dashboard/Dashboard.test.tsx`) |
| Histórico | `useHistoryEntries` | Carga por item, limpeza sem seleção, falhas e cancelamento de consulta obsoleta (`src/features/history/useHistoryEntries.test.tsx`) |
| Histórico | `HistoryDrawer` | Estado sem item, dados do evento, carregamento, erro, estado vazio e controles de fechamento (`src/features/history/HistoryDrawer.test.tsx`) |
| Exportação | `useInventoryExport` | Preparação dos dados, falhas, estados de carregamento, exportação CSV/PDF completa, exportação da página e descarte (`src/features/export/useInventoryExport.test.tsx`) |
| Exportação | `ExportModal` | Exibição da contagem, seleção de CSV/PDF e fechamento pelo botão ou fundo (`src/features/export/ExportModal.test.tsx`) |

Os testes de endpoint usam `fetch` simulado e validam o cliente frontend; não substituem testes de integração contra o backend real.
