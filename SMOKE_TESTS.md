# Roteiro de smoke tests manuais

Checklist para validar os fluxos locais com a interface, o backend Spring e o Supabase. Use após mudanças em autenticação, perfil, inventário, permissões ou exportação.

As contas locais e seus papéis estão documentados no [README do backend](../cbpmsp.api/README.md#contas-locais-para-teste). Não use essas credenciais em ambientes hospedados.

## Preparar o ambiente

- [ ] Inicie a stack do backend/Supabase com `..\cbpmsp.api\scripts\local.ps1 start` e o frontend com `npm start`.
- [ ] Confirme que `http://localhost:3000`, `http://localhost:8081/api/test` e `http://localhost:8081/actuator/health` respondem.
- [ ] Confirme que há tipos aprovados e entidades de localização no banco local. O frontend consulta tipos por `GET /api/v1/inventory/types` e locais por `GET /api/v1/inventory/location-entities`.
- [ ] Use uma janela privada ou encerre a sessão antes de trocar de conta. A role exibida deve vir de `GET /api/v1/me`.
- [ ] Use um número de patrimônio único, por exemplo `SMOKE-AAAAMMDD-01`. Entradas, saídas, transferências e revisões persistem no banco local; registre IDs e motivos para identificar os dados de QA.

Para a unidade do perfil, o frontend chama `GET /api/v1/inventory/locations/units?q=Hol&page=0&size=10`. Digite pelo menos três caracteres do nome e selecione uma sugestão.

## Verificações comuns

- [ ] Entre com cada conta e confirme nome e role.
- [ ] Atualize a página. A sessão deve ser restaurada e o perfil carregado pela API.
- [ ] Navegue por **Visão geral**, **Estoque patrimonial** e **Meu perfil**; confira página, título e rota.
- [ ] Altere o tema, atualize a página e confirme que a preferência foi mantida.
- [ ] Edite o perfil e salve uma alteração controlada. E-mail e role permanecem somente leitura.
- [ ] Encerre a sessão pela navegação e confirme que a tela de login aparece.

## Perfil Leitura (`reader`)

- [ ] Confirme que o estoque e o dashboard mostram somente unidades ativas permitidas para a conta.
- [ ] Pesquise uma unidade e teste filtros de estado operacional, SGB, EB e localização interna.
- [ ] Abra o histórico de uma unidade visível. Unidades fora do escopo não devem aparecer nem ser acessíveis pelo histórico.
- [ ] Confirme que ações de entrada, baixa, transferência, edição e revisão de tipos não são oferecidas.
- [ ] Exporte a página atual e o estoque completo em PDF/CSV; confira que os arquivos contêm apenas dados visíveis para a conta.

## Perfil Almoxarife (`almoxarife`)

- [ ] Solicite um tipo mestre de QA em **Novo tipo**. A solicitação deve ficar pendente até a revisão administrativa.
- [ ] Registre uma entrada usando um tipo aprovado, uma localização existente, número de patrimônio e motivo. A unidade deve ficar ativa sem aprovação de item.
- [ ] Registre uma transferência para outra localização e uma baixa para uma unidade de QA. Confirme atualização do estoque e eventos no histórico.
- [ ] Edite uma unidade e altere somente os campos operacionais permitidos. Mudanças de localização devem usar transferência.
- [ ] Confira filtros, paginação, histórico e exportação no escopo da conta.

## Perfil Administrador (`adm`)

- [ ] Abra a lista de tipos pendentes, aprove um tipo de QA e confirme que ele aparece nas sugestões de tipos aprovados.
- [ ] Rejeite outro tipo de QA e informe o motivo solicitado. Confirme que a solicitação deixa de aparecer na lista pendente.
- [ ] Registre uma entrada com um tipo aprovado e confira a unidade no estoque.
- [ ] Edite campos administrativos aceitos por `PATCH /api/v1/inventory/items/{id}`. Use movimentações para transferir ou baixar unidades.
- [ ] Teste filtros, paginação, histórico, preferências de colunas e exportação.

## Fluxo entre perfis

- [ ] Como **Almoxarife**, solicite um tipo novo com nome exclusivo.
- [ ] Como **Administrador**, aprove a solicitação. Faça também uma rejeição de teste com motivo preenchido.
- [ ] Como **Almoxarife**, registre uma entrada com o tipo aprovado e uma localização existente.
- [ ] Como **Reader**, confirme que a unidade ativa está visível e que a solicitação de tipo rejeitada não cria uma unidade.
- [ ] Como **Administrador**, confira os tipos revisados, movimentações e eventos de histórico dos registros de QA.

## Cobertura automatizada

Os testes de interface e do cliente HTTP simulam os serviços da API; não substituem um fluxo integrado com Supabase e PostgreSQL reais. Consulte [MAPA_TESTES_API.md](./MAPA_TESTES_API.md) e o [README do backend](../cbpmsp.api/README.md#run-automated-tests) para os detalhes das suítes disponíveis.
