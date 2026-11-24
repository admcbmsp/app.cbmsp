# Pendências e decisões de produto

Atualizado em 24/11/2026.

Este documento acompanha o frontend integrado com Supabase Auth e a API Spring Boot. O [README](README.md) contém os passos atuais de configuração e execução. Requisitos e decisões registrados durante a criação do protótipo continuam preservados no [plano histórico](PLANO_IMPLEMENTACAO_PROTOTIPO.md), mas as premissas de armazenamento local, login simulado e ausência de API não descrevem a aplicação atual.

## Estado atual observado no frontend

- A sessão é autenticada pelo Supabase e o perfil é carregado de `GET /api/v1/me`.
- Inventário, catálogo, histórico e operações de criação, edição, aprovação e rejeição usam a API.
- Os filtros e a paginação da consulta são enviados ao backend; a API é responsável por autorizar os dados retornados.
- O formulário seleciona um registro do catálogo e envia os campos patrimoniais para o servidor.
- A ficha inclui campos de localização `SGB`, `EB` e `internalLocation`, além de estado operacional e origem.
- Histórico e exportações são alimentados por dados da API. A exportação geral solicita as páginas permitidas para a conta autenticada.

Esta seção descreve o comportamento do frontend e as rotas documentadas; regras de acesso, persistência e integridade de dados devem continuar sendo verificadas no backend.

## Decisões ainda abertas

Estas definições não devem ser presumidas pela implementação:

- **Catálogo Geral e ficha patrimonial:** o frontend já referencia um registro de catálogo separado da ficha. Confirmar a regra de nomes operacionais genéricos, prevenção de duplicidades e o fluxo de aprovação de novos registros.
- **Localização:** os campos `SGB`, `EB` e localização interna existem na integração. Confirmar a hierarquia oficial, valores permitidos, escopo por perfil e regras de movimentação entre unidades.
- **Origem da carga:** o campo `origin` faz parte da ficha. Confirmar os valores oficiais, incluindo Estado (PMESP), Prefeitura/Convênio e Doação/Terceiros.
- **Referência documental:** o histórico pode apresentar uma referência documental. Confirmar em quais ações ela é obrigatória, quem pode informá-la e como será validada.
- **Exportação geral:** atualmente o frontend solicita o conjunto visível à conta autenticada. Confirmar se o comando deve ser exclusivo do gestor ou permanecer disponível aos perfis autorizados pela API.
- **Itens rejeitados:** confirmar se perfis administrativos precisam de uma consulta ou arquivo próprio para itens `rejected`, além das opções de filtro disponíveis.
- **I-23-PM:** o frontend usa `Operacional`, `Em Manutenção`, `Inservível` e `Em Trânsito (FMM)`, com condição `Novo`, `Bom` ou `Regular` quando operacional. Manter a confirmação dos rótulos e da regra junto à referência oficial.

## Implementações integradas observadas

### Concluído — Fluxo de aprovação e status

- Adicionar o status administrativo `rejected`.
- Manter itens criados pelo almoxarife como `pending`.
- Ocultar itens `pending` e `rejected` da consulta operacional do `reader`.
- Permitir somente ao gestor alterar o status do item.
- Aprovação do gestor: `pending` → `active`.
- Rejeição do gestor: `pending` → `rejected`.
- Fazer itens criados pelo gestor entrarem automaticamente como `active`.
- Criar no dashboard do almoxarife e do gestor um card com a lista de itens pendentes.
- Atualizar testes para aprovação, rejeição e regras de visibilidade.

### Concluído — Status operacional I-23-PM

- Substituir o uso principal de `novo`, `semi-novo`, `desgastado` e `fora-de-uso`.
- Implementar `Operacional`, `Em Manutenção`, `Inservível` e `Em Trânsito (FMM)`.
- Implementar `Novo`, `Bom` e `Regular` como condição subordinada a `Operacional`.
- Atualizar badges, filtros, formulário, resumo e dashboard.
- Definir como os dados mockados/importados serão convertidos para o novo padrão.

### Concluído — Cidade/unidade

- Adicionar `cidade` ou `unidade` ao modelo e aos dados.
- Exibir o campo na tabela e na ficha de edição.
- Permitir que o almoxarife edite a cidade/unidade.
- Atualizar o `lastTimeTouched` quando a cidade/unidade for alterada.
- Manter SGB e alocação interna fora desta etapa, até nova decisão.

### Concluído — Histórico na tabela

- Remover a tela de detalhes como fluxo principal.
- Adicionar a ação `Histórico` na linha do patrimônio.
- Registrar eventos de inclusão, edição, movimentação e remoção.
- Incluir, no mínimo, usuário, data/hora, ação, status anterior, status novo e cidade anterior/nova quando aplicável.
- Adicionar `lastTimeTouched` à ficha e à tabela.
- Definir o comportamento para itens rejeitados: manter o registro no histórico ou removê-lo completamente da consulta administrativa.

### Concluído — Visualização configurável

- Criar controle “Configurar visualização”.
- Exibir checkboxes para ligar/desligar colunas.
- Incluir, quando disponíveis, Registro/descrição, patrimônio, tipo, status administrativo, status operacional, condição, cidade, valor, modelo, marca, especificação, datas, origem e `lastTimeTouched`.
- Garantir que a coluna de ações permaneça sempre visível.
- Avaliar persistência da preferência em `localStorage`.

### Concluído — Exportação

- Adicionar exportação em PDF na tela de consulta.
- Exportar a consulta respeitando filtros, colunas selecionadas e permissões do usuário.
- Adicionar no navegador lateral uma ação de exportação geral.
- Permitir escolher CSV ou PDF no fluxo de exportação geral.
- Confirmar a regra de acesso ao comando “todos os itens”.
- Testar caracteres acentuados, valores monetários, datas, status e colunas ocultas.

## Funcionalidades ainda adiadas ou incompletas

- Ações rápidas `Mover Local` e `Alterar Status`.
- Fluxo completo de validação dessas ações por documento.
- Regras completas de movimentação por SGB, unidade/cidade e alocação interna. Os campos já aparecem na integração; valores oficiais, escopos e fluxo de movimentação ainda dependem de definição.
- Modelagem definitiva do Catálogo Geral, caso o cliente confirme que ela deve ser separada da ficha patrimonial.

## 4. Referência histórica — limitações do protótipo inicial

Os itens desta seção descrevem o protótipo local e não devem ser lidos como arquitetura atual. Os requisitos que continuam abertos foram mantidos acima.

- Os dados, histórico, preferência de colunas e tema ficam somente na sessão/localStorage; ainda não há API ou banco de dados.
- O modelo ainda possui `quantidade` editável por item; manter esse comportamento até a decisão sobre Catálogo Geral versus ficha patrimonial.
- A aprovação implementada é da ficha patrimonial. A entidade separada de Catálogo Geral, com bloqueio de nomes duplicados, ainda não foi modelada.
- SGB, alocação interna, origem da carga e referência documental ainda não fazem parte do formulário.
- As ações rápidas `Mover Local` e `Alterar Status` seguem adiadas, conforme instrução do cliente.
- A consulta de itens rejeitados para perfis administrativos e a regra definitiva de exportação geral ainda precisam ser confirmadas.
- O histórico e os arquivos CSV/PDF são uma simulação local para validação do fluxo; não substituem o inventário oficial anual.

## 5. Critérios de negócio para a próxima validação integrada

- Almoxarife cria item e ele aparece como `pending`, sem aparecer para o `reader`.
- Gestor visualiza a lista de pendentes, aprova ou rejeita o item.
- Item aprovado aparece para o `reader`; item rejeitado não aparece na lista operacional.
- Item criado pelo gestor aparece imediatamente como `active`.
- Status operacional e condição seguem a I-23-PM.
- Almoxarife consegue editar cidade/unidade.
- Histórico fica acessível na coluna de ações.
- `lastTimeTouched` é atualizado em toda alteração relevante.
- Usuário consegue configurar as colunas visíveis.
- Consulta pode ser exportada em PDF.
- Menu lateral permite escolher CSV ou PDF para exportação geral, respeitando a permissão definida.

## 6. Validação manual da integração

1. Iniciar Supabase e API conforme o [README](README.md) e entrar com uma conta de desenvolvimento documentada pelo backend.
2. Criar um patrimônio como almoxarife.
3. Confirmar status `pending`, ausência na consulta do `reader` e presença no card de pendências.
4. Entrar como gestor e aprovar o item; confirmar que ele passa a aparecer para o `reader`.
5. Criar outro item como almoxarife e rejeitá-lo; confirmar que ele não entra na lista operacional.
6. Criar item como gestor; confirmar status inicial `active`.
7. Editar localização como almoxarife e verificar `lastTimeTouched` e histórico no servidor.
8. Alterar os checkboxes de colunas e verificar a tabela.
9. Exportar a consulta em PDF.
10. Usar o menu lateral e exportar em CSV e PDF; conferir que o conjunto respeita o perfil.

