# Glossário de termos da aplicação

Use estes termos nas telas, mensagens, botões, filtros e arquivos exportados. O objetivo é que cada conceito tenha um nome claro e consistente.

| Termo | Como usar |
| --- | --- |
| **Inventário** | Nome curto da área que reúne os bens cadastrados. Use **Inventário de bens** em títulos e **Inventário** na navegação. Para ir até lá, use **Ver inventário**. Evite alternar com “estoque patrimonial” ou “almoxarifado”. |
| **Bem** | Objeto físico acompanhado pela aplicação. Prefira “bem” a “item” quando o texto se refere ao objeto. |
| **Cadastro** | Informações registradas sobre um bem e seu processo de aprovação. Use “cadastro” para ações e para a **Situação do cadastro**; não use como sinônimo do bem físico. |
| **Tipo de bem** | Nome usado para agrupar bens semelhantes. Use em busca, agrupamentos e filtros. |
| **Categoria** | Classificação do tipo de bem. Use este termo no filtro e na coluna que exibem essa classificação. |
| **Visualização salva** | Conjunto salvo de filtros e colunas da tabela. Prefira “Visualizações salvas” aos termos técnicos “layout” ou “modelo”. |
| **Situação do cadastro** | Etapa administrativa do cadastro: **Ativo**, **Aguardando aprovação**, **Não aprovado** ou **Inativo**. |
| **Situação de uso** | Como o bem está sendo usado: **Operacional**, **Em manutenção**, **Fora de uso** ou **Em trânsito (FMM)**. Não confunda com a situação do cadastro. |
| **Condição** | Estado físico do bem: **Novo**, **Bom** ou **Regular**. |
| **Pendência** | Cadastro que ainda aguarda aprovação. Em mensagens voltadas ao usuário, prefira dizer **Aguardando aprovação** e explique quem precisa agir. |
| **Bens ativos** | Cadastros aprovados e liberados no inventário. A situação de uso é exibida separadamente; não prometa que todos podem ser movimentados. |
| **Acesso para consulta** | Nome apresentado para o perfil interno `reader`, que pode consultar os bens. Use **Consulta** em espaços curtos, como o perfil mostrado junto ao nome. |
| **Almoxarife** / **Administrador** | Nomes dos outros perfis. Mantenha estes termos nas telas de perfil e nas mensagens de aprovação. |
| **Número de patrimônio** | Identificador patrimonial do bem. Use o termo completo nos campos e nas tabelas. |
| **SGB**, **EB** e **FMM** | Siglas do domínio mantidas como aparecem nos dados oficiais. Não invente expansões; explique a sigla perto do campo se isso for necessário para a tarefa. |

## Tom e redação

- Escreva para a pessoa que está usando a tela: diga o que ela pode consultar, preencher ou fazer.
- Prefira ações diretas, como **Ver inventário**, **Cadastrar bem** e **Salvar cadastro**.
- Não mostre detalhes de implementação, como API, servidor, backend, rotas técnicas ou páginas carregadas. Use mensagens como **Carregando inventário…** ou **Preparando o arquivo para download…**. Se a coluna técnica de identificador interno for necessária, chame-a de **Código interno**.
- Diferencie claramente cadastro, situação de uso e condição física.
- Evite substantivos vagos como “registro”, “item” e “ativo” quando “cadastro” ou “bem” forem mais precisos.
