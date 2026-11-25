# TODO — Revisão de qualidade

Este arquivo acompanha as melhorias técnicas identificadas na revisão de qualidade. As decisões funcionais continuam detalhadas em [PENDENCIAS_PROJETO.md](./PENDENCIAS_PROJETO.md).

## Concluído

- [x] Ajustar testes existentes para considerar o cancelamento de requisições com `AbortSignal`.
- [x] Reutilizar o estilo do botão e padronizar os espaços de conteúdo e ícones.
- [x] Usar DTOs explícitos nos serviços da API e propagar cancelamentos.
- [x] Atualizar a documentação do frontend integrado.
- [x] Converter tipos de objeto para interfaces e organizar DTOs por área em `src/services/api/dto`.
- [x] Separar tipos de view e de seed em arquivos próximos às respectivas áreas.

## Prioridade 1 — Melhorias médias de maior impacto

- [x] Adicionar testes para `src/services/api`: autenticação e headers, tratamento de respostas de erro, cancelamento e paginação.
- [x] Extrair uma função reutilizável para carregar todas as páginas. `listAllInventory` e `listAllHistory` usam agora o helper `fetchAllPages`.
- [x] Melhorar a acessibilidade do histórico, do formulário e da exportação: semântica de diálogo, foco inicial/restaurado, navegação por teclado e fechamento por `Escape`.

## Prioridade 2 — Grandes alterações

- [x] Dividir `src/App.tsx` por áreas funcionais, como autenticação, dashboard, inventário, histórico e exportação.
- [x] Extrair hook para filtros/paginação do inventário, reduzindo o estado mantido em `InventoryPage`.
- [x] Extrair hook para o formulário de inventário, reduzindo o estado mantido em `ItemModal`.
- [x] Validar os JSONs recebidos da API em runtime na fronteira do serviço. Interfaces TypeScript não validam dados recebidos durante a execução.

## Prioridade 3 — Refinos menores

- [x] Confirmar se os dados de protótipo em `src/data` ainda têm utilidade; remover ou arquivar os seeds que não forem usados pela aplicação integrada. Os arquivos não tinham consumidores fora do próprio módulo legado e foram removidos.
- [x] Melhorar a formatação de JSX e funções muito condensadas para facilitar revisão e manutenção. Foram organizados os componentes de autenticação, dashboard, inventário, histórico e exportação.

## Validação pendente

- [x] Executar a suíte de testes existente e o build depois das próximas alterações técnicas.
- [ ] Fazer uma validação manual do fluxo completo com Supabase e API locais.

## Decisões funcionais em aberto

Estes itens dependem de confirmação de regras do produto e estão registrados em [PENDENCIAS_PROJETO.md](./PENDENCIAS_PROJETO.md):

- [ ] Regras do Catálogo Geral, prevenção de duplicidades e aprovação de novos registros.
- [ ] Hierarquia de localização, valores permitidos, escopo por perfil e movimentação entre unidades.
- [ ] Valores oficiais para a origem dos itens.
- [ ] Ações que exigem referência documental e validação dessa referência.
- [ ] Permissões para exportação geral.
- [ ] Consulta administrativa de itens rejeitados.
- [ ] Confirmação dos rótulos e regras operacionais da I-23-PM.
