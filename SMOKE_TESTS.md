# Roteiro de smoke tests manuais

Checklist para validar os fluxos principais no ambiente local, usando a interface real, a API Spring e o Supabase local. Rode depois de mudanças que afetem autenticação, perfil, inventário, permissões ou exportação.

As contas abaixo são fixtures exclusivamente locais e estão documentadas no [README do backend](../cbpmsp.api/README.md#contas-locais-para-teste). Não use essas credenciais em ambientes hospedados.

## Preparar o ambiente

- [ ] Inicie a stack local do backend/Supabase com `..\cbpmsp.api\scripts\local.ps1 start` e o frontend com `npm start` na raiz deste repositório.
- [ ] Confirme que a página abre em `http://localhost:3000` e que `http://localhost:8081/api/test` e `http://localhost:8081/actuator/health` respondem com sucesso.
- [ ] Confirme que o seed local contém registros aprovados no catálogo e entidades de localização já cadastradas. O frontend só permite escolher locais existentes; o cadastro de locais é feito diretamente no banco.
- [ ] Use uma janela privada ou encerre a sessão anterior antes de testar outra conta. A role deve vir do perfil retornado pela API.
- [ ] Para criar ou alterar itens, use identificadores únicos, por exemplo, `SMOKE-AAAAMMDD` na descrição quando o perfil puder editá-la. Itens criados como almoxarife não enviam descrição; anote o UUID, catálogo, local e horário para encontrá-los. As operações persistem no banco local. Ao terminar, rejeite os itens pendentes de teste ou desative os aprovados; não rode `reset` se precisar preservar outros dados locais.

> **Bloqueio conhecido: busca de Unidade no perfil.** Para buscar, a interface precisa de pelo menos três caracteres do nome da unidade (por exemplo, `Hol` para encontrar Holambra; não digite o prefixo `EB`) e o usuário deve selecionar uma sugestão. O frontend chama `GET /api/v1/catalog/units`, mas o `CatalogController` atual do backend expõe somente `GET /api/v1/catalog`. Portanto, a busca não pode passar com o backend neste estado. Um usuário cujo perfil ainda não tem unidade pode ficar impedido de completar o perfil até o backend implementar esse endpoint.

## Verificações comuns a todas as contas

Execute esta seção ao entrar com cada perfil:

- [ ] Entre com a conta local correspondente e confirme que a sessão abre a aplicação, mostra o nome e exibe a role correta na navegação.
- [ ] Atualize a página. A sessão deve ser restaurada e a API deve carregar o perfil novamente, sem voltar ao login nem exibir erro de autenticação.
- [ ] Navegue entre **Visão geral**, **Estoque patrimonial** e **Meu perfil**; confirme que a rota e o título acompanham a página selecionada.
- [ ] Alterne o tema e atualize a página. A preferência deve continuar aplicada à mesma conta.
- [ ] Abra **Meu perfil**. Confira os campos de identificação e contato. Se editar, salve uma alteração controlada, confirme a mensagem e o nome atualizado na navegação; restaure o valor original depois. A busca de unidade segue o bloqueio acima.
- [ ] Confirme que e-mail e role são somente leitura no perfil e não são alterados ao salvar os demais campos.
- [ ] Encerre a sessão pela navegação. A tela de login deve aparecer; atualizar a página não deve restaurar a sessão encerrada.

## Perfil Leitura (`reader`)

- [ ] No dashboard, confirme que os números e itens recentes correspondem apenas aos registros que essa conta pode consultar.
- [ ] Abra o estoque. Devem aparecer somente itens ativos; a lista de status administrativos não deve oferecer pendente, rejeitado ou desativado.
- [ ] Pesquise um item conhecido e teste os filtros de status operacional, SGB, EB e localização interna. Confirme que os resultados mudam, a paginação volta à primeira página ao alterar um filtro e **Limpar filtros** restaura a consulta.
- [ ] Abra o histórico de um item ativo e confira que os eventos são exibidos. Itens fora do escopo não devem aparecer na tabela nem ser acessíveis pelo histórico.
- [ ] Confirme que **Novo item**, **Editar item**, **Aprovar item** e **Rejeitar item** não aparecem para esse perfil.
- [ ] Exporte a página atual em PDF e o estoque completo em CSV e PDF. Os arquivos devem abrir e conter somente os dados acessíveis ao perfil.

**Cobertura automatizada relacionada:** `src/App.test.tsx` (fluxo do reader, consulta e ausência de criação), `src/features/dashboard/Dashboard.test.tsx` (ações por role), `src/features/inventory/InventoryPage.test.tsx` e `useInventoryQuery.test.tsx` (filtros), `src/features/history/HistoryDrawer.test.tsx` e `useHistoryEntries.test.tsx` (histórico), `src/features/export/useInventoryExport.test.tsx` e `ExportModal.test.tsx` (exportação). Esses testes simulam a API.

## Perfil Almoxarife (`almoxarife`)

- [ ] Confirme que o dashboard e o estoque mostram itens pendentes além dos ativos, sem oferecer ações administrativas de aprovação ou rejeição.
- [ ] Crie um item de teste escolhendo um registro aprovado do catálogo e uma entidade de localização existente. Preencha os campos disponíveis para o almoxarife e salve.
- [ ] Confirme a mensagem de sucesso, a atualização da lista e o status **Pendente** do novo item.
- [ ] Edite o item de teste. Altere condição/estado operacional ou localização e salve; confira os valores atualizados no estoque e no histórico.
- [ ] Confirme que campos administrativos, como status administrativo, valor e número de patrimônio, não podem ser alterados pelo almoxarife.
- [ ] Teste busca, filtros, paginação, histórico e exportação CSV/PDF. A exportação completa deve corresponder ao escopo retornado para esse perfil.
- [ ] Confirme que os controles de aprovar/rejeitar continuam ausentes no dashboard e no estoque.

**Cobertura automatizada relacionada:** `src/features/inventory/ItemModal.test.tsx` (local existente), `useInventoryForm.test.tsx` (payload restrito e edição), `src/features/dashboard/Dashboard.test.tsx` (ações por role), `src/features/inventory/InventoryPage.test.tsx`, `src/features/history/*` e `src/features/export/*`. O fluxo completo com persistência real não está automatizado.

## Perfil Administrador (`adm`)

- [ ] Confirme que dashboard e estoque incluem itens ativos, pendentes, rejeitados e desativados, respeitando os filtros escolhidos.
- [ ] Com um item pendente de teste, aprove-o. Confirme o novo status ativo, a atualização das métricas/listas e o evento no histórico.
- [ ] Com outro item pendente de teste, rejeite-o. Confirme o status rejeitado, a atualização das métricas/listas e o evento no histórico.
- [ ] Crie um item de teste com catálogo aprovado e localização existente. Preencha os campos administrativos disponíveis e confirme que o item é criado ativo.
- [ ] Edite um item de teste e altere campos administrativos permitidos, como valor, patrimônio ou status. Confirme a persistência e o histórico da alteração.
- [ ] Confirme que itens que não estão pendentes não oferecem aprovação/rejeição e que uma revisão concluída não pode ser repetida.
- [ ] Teste busca, todos os filtros, paginação, histórico, preferências de colunas e exportação da página em PDF e do estoque completo em CSV/PDF.
- [ ] Encerre o teste limpando os registros de QA: rejeite os pendentes e desative os aprovados, sem alterar registros de negócio.

**Cobertura automatizada relacionada:** `src/App.test.tsx` (aprovação pelo fluxo da aplicação), `src/features/dashboard/Dashboard.test.tsx`, `src/features/inventory/useInventoryForm.test.tsx` (campos administrativos), `src/features/inventory/InventoryPage.test.tsx`, `src/features/history/*` e `src/features/export/*`. A UI usa a API simulada nesses testes.

## Fluxo entre perfis: criação e revisão

Use este fluxo para confirmar a integração funcional entre as três permissões. Ele cria dados persistentes; use somente o banco local e identificadores únicos.

- [ ] Como **Almoxarife**, crie dois itens identificados como QA, usando catálogo aprovado e locais existentes. Confirme que ambos ficam pendentes.
- [ ] Como **Administrador**, localize os dois itens; aprove um e rejeite o outro.
- [ ] Como **Reader**, confirme que o item aprovado está visível e que os itens pendente/rejeitado não aparecem.
- [ ] Como **Administrador**, confirme os dois resultados e seus respectivos eventos no histórico; depois desative o item aprovado de QA.

## O que os testes automatizados já cobrem

| Área | Testes existentes | Relação com este roteiro |
| --- | --- | --- |
| Interface e permissões | `src/App.test.tsx` e testes em `src/features/**` | Exercitam telas, hooks e fluxos entre componentes, mas substituem a API por mocks. |
| Cliente HTTP | `src/services/api/index.test.ts` | Valida token, headers, respostas de erro, cancelamento e paginação com `fetch` simulado. Não chama o backend. |
| Segurança HTTP no backend | `SecurityAccessWebTests.java` | Usa `MockMvc` e `@WebMvcTest`; valida bearer token, autenticação/autorização e erro HTTP, com decoder, perfil e serviço de inventário mockados. |
| Regras de perfil, catálogo e inventário | `AppProfileAccessServiceTest.java`, `CatalogServiceTest.java`, `InventoryItemServiceTest.java` | Exercitam regras e SQL/JDBC usando dependências simuladas; não usam Supabase/PostgreSQL reais. |
| Validação de controllers | `InventoryItemControllerValidationTest.java` | Chama métodos do controller diretamente com serviços mockados; não é teste HTTP integrado. |
| Inicialização do Spring | `ApplicationTests.java` | Carrega o contexto, mas substitui `JdbcTemplate`; não percorre um fluxo com banco real. |
| Contrato do schema | `DatabaseSchemaContractTest.java` | Testa a validação do contrato do schema com `JdbcTemplate` simulado. |

**Resultado da verificação:** não encontrei um teste automatizado de integração que rode estes fluxos com frontend, Supabase Auth, API e PostgreSQL reais, nem uma suíte E2E no frontend. `src/App.test.tsx` integra componentes da aplicação, mas os serviços da API são mockados. O README do backend relata smoke manual anterior contra Supabase local (incluindo criação, aprovação, visibilidade e histórico), mas também informa que esses testes ainda não são repetíveis/automatizados: [README do backend — testes automatizados e smoke local](../cbpmsp.api/README.md#run-automated-tests).

Para os comandos da suíte unitária atual, consulte [MAPA_TESTES_API.md](./MAPA_TESTES_API.md) e o [README do backend](../cbpmsp.api/README.md#run-automated-tests). Este roteiro é manual e não substitui essas suítes.
