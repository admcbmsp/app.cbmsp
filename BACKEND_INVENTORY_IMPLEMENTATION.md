# Briefing de implementação do backend de inventário

## Comando para abrir o repositório

No PowerShell:

```powershell
Set-Location 'C:\Users\Admin\Desktop\Projects\OnGoing\cbpmsp.api'
```

## Instrução de implementação

Implemente no backend o novo fluxo de cadastro mestre e movimentação do inventário. Antes de alterar o código, inspecione a estrutura atual, os endpoints, entidades, regras de autorização e os scripts SQL existentes. Alinhe a nomenclatura do código, API e PostgreSQL, removendo os conceitos antigos de catálogo quando eles representarem o cadastro mestre de tipos de inventário.

### Conceitos e nomenclatura

Use nomes curtos e consistentes:

- **InventoryType** / `inventory_types`: tipo mestre aprovado, por exemplo, “Mangueira de salvamento”.
- **InventoryItem** / `inventory_items`: unidade física concreta daquele tipo.
- **InventoryMovement** / `inventory_movements`: entrada, baixa/saída ou transferência de uma unidade.
- Use `inventory_type_id` como chave estrangeira da unidade para o tipo mestre.

Substitua `CatalogRecord` / `catalog_records` e `catalog_record_id` por esses nomes nos modelos, DTOs, serviços, repositórios, rotas e SQL, conforme aplicável. Preserve e renomeie o serviço/tabela de unidades do Corpo de Bombeiros usado para validar o campo EB, se ele for um conceito separado; não o confunda com `InventoryType`.

### Regras de negócio

1. Um `InventoryType` representa a definição/categoria do equipamento; vários `InventoryItem` podem pertencer ao mesmo tipo.
2. O nome do tipo é a identidade canônica. Marca e modelo não são campos do tipo nem da unidade; se forem úteis, podem ser registrados nas anotações da unidade.
3. Mantenha a descrição que faça sentido no domínio atual. A unidade concreta deve poder guardar anotações específicas, como “mangueira com leve vazamento”. Cada unidade também precisa dos dados operacionais que já existem no projeto, como número de patrimônio, localização física, situação e datas pertinentes.
4. O usuário pode digitar livremente o nome de um tipo. A partir de três caracteres, a API de busca deve sugerir tipos existentes para evitar variações e duplicidades, como “Mangueira de salvamento” e “Mangueira para salvamento”. Não inclua quantidade em estoque nas sugestões.
5. A criação de um tipo mestre gera uma solicitação pendente de aprovação. Somente usuários autorizados podem aprovar ou rejeitar essa solicitação. Tipos pendentes ou rejeitados não podem ser usados para cadastrar unidades.
6. Se já existir um tipo equivalente, informe que ele já está cadastrado e oriente o usuário a registrar uma movimentação para adicionar uma unidade. Não crie outro tipo silenciosamente. Aplique comparação normalizada no servidor para diferenças de caixa, acentuação, espaços e pontuação; use a revisão/aprovação para tratar nomes parecidos sem fundir tipos automaticamente.
7. Entrada, baixa/saída e transferência de unidades são movimentações de inventário e não exigem aprovação de cadastro mestre. Registre autor, data, tipo de movimento, unidade, localização de origem/destino quando aplicável e motivo. Mantenha histórico auditável; evite apagar movimentos já registrados.
8. A entrada de unidade nova deve associá-la a um tipo aprovado e capturar os dados concretos necessários, incluindo localização e patrimônio quando aplicável. Baixa/saída e transferência devem referenciar uma unidade existente e atualizar seu estado/localização de forma consistente.
9. A validação deve existir no backend, mesmo que o frontend também apresente sugestões ou bloqueie ações.

### API esperada

Adapte os paths ao padrão existente do projeto, mantendo estes recursos e comportamentos:

- `GET /api/v1/inventory/types`: listar/buscar tipos aprovados; aceitar `q` e paginação. A busca deve suportar sugestões a partir de três caracteres e não retornar totais de estoque.
- `POST /api/v1/inventory/types`: solicitar criação de tipo mestre, com estado inicial pendente.
- Endpoints administrativos para listar solicitações pendentes e aprovar/rejeitar um tipo, com autorização explícita.
- `GET /api/v1/inventory/items` e `GET /api/v1/inventory/items/{id}`: consultar unidades concretas.
- `PATCH` ou `PUT /api/v1/inventory/items/{id}`: atualizar campos editáveis da unidade, seguindo o padrão existente.
- `GET /api/v1/inventory/items/{id}/movements`: consultar o histórico da unidade.
- `POST /api/v1/inventory/movements`: registrar entrada, baixa/saída ou transferência, validar a operação e atualizar a unidade dentro de uma transação.

Use DTOs de request/response específicos, validação clara e códigos HTTP coerentes. Uma tentativa de criar um tipo já existente deve retornar erro de conflito (`409`) com mensagem útil e, se possível, os tipos correspondentes para o frontend orientar o usuário a movimentar uma unidade.

### PostgreSQL, SQL e dados locais

O projeto está em estágio inicial e foi autorizado reconstruir o banco do zero para desenvolvimento. Atualize os scripts SQL/schema/seed do backend para que um novo desenvolvedor consiga iniciar o projeto e obter o schema alinhado às regras acima e dados de teste úteis.

- Não crie uma migração de dados legados. Remova/recrie as estruturas antigas de catálogo que foram substituídas pelo novo modelo, em vez de manter nomes antigos em paralelo.
- Garanta chaves estrangeiras, índices, constraints, estados de aprovação e índices/validação para impedir duplicidade normalizada de tipos.
- Seed local com alguns tipos aprovados, pelo menos um tipo pendente e unidades concretas distribuídas em localizações, cobrindo entrada, transferência e baixa/histórico conforme o mecanismo de seed existente.
- O reset destrutivo deve ser limitado explicitamente ao ambiente local/teste. Não execute reset contra banco compartilhado ou produção.
- Documente o comando para resetar, aplicar o schema e popular o banco local, usando as ferramentas já adotadas no repositório.

### Critérios de aceite

- O schema novo pode ser criado do zero e preenchido pelo seed, sem depender de migração ou dados antigos.
- Um tipo mestre possui várias unidades concretas; não é necessário criar outro tipo para adicionar uma unidade do mesmo equipamento.
- Tipos novos ficam pendentes até aprovação; movimentações de unidades existentes/newly entered não passam por essa aprovação.
- A busca de tipos não revela quantidade em estoque e começa a sugerir a partir de três caracteres.
- Duplicidade exata após normalização é recusada pelo backend com resposta clara; nomes semanticamente parecidos podem ser revisados sem mesclagem automática.
- Entradas, baixas/saídas e transferências atualizam a unidade e deixam histórico auditável.
- Remova ou adapte referências antigas a `CatalogRecord` e `catalog_record_id` que ainda representem tipo mestre.
- Compile e execute os testes automatizados relevantes do backend; corrija falhas causadas por esta implementação e relate qualquer verificação que não pôde ser executada.

Ao concluir, informe os arquivos alterados, comandos SQL/reset/seed disponíveis, endpoints implementados, verificações realizadas e divergências ou avisos restantes.
