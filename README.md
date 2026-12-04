# CBM SP — Almoxarifado patrimonial

Frontend React integrado ao backend Spring Boot e ao Supabase Auth. O perfil e a função do usuário vêm de `GET /api/v1/me`; o inventário e o histórico são carregados da API e as alterações são persistidas no servidor.

## Desenvolvimento local

Use Node.js 20+ e npm. O backend irmão documenta a configuração completa do Supabase local em `../cbpmsp.api/README.md`. Inicie a stack Supabase, importe os dados mock locais e execute a API conforme as instruções desse projeto. Depois, configure o frontend:

```powershell
Copy-Item .env.example .env.local
```

Edite `.env.local` e cole a chave pública `anon` fornecida pelo Supabase local em `REACT_APP_SUPABASE_ANON_KEY`. Use somente a chave pública no navegador. O arquivo `.env.local` é ignorado pelo Git.

Para consultar a chave pública da stack local, execute no repositório `cbpmsp.api`:

```powershell
npx --yes supabase@2.109.1 status -o env
```

Instale as dependências e inicie a aplicação:

```powershell
npm install
npm start
```

A aplicação abre em `http://localhost:3000`. Por padrão, o frontend usa a API em `http://localhost:8081` e o Supabase Auth em `http://127.0.0.1:55321`. Ajuste os endereços pelas variáveis em `.env.local` quando necessário. O backend local já permite as origens `localhost:3000` e `127.0.0.1:3000`.

Contas locais documentadas pelo backend:

- `reader@cbmsp.test` — `local-reader-password`
- `almoxarife@cbmsp.test` — `local-almoxarife-password`
- `adm@cbmsp.test` — `local-admin-password`

Essas contas são fixtures de desenvolvimento do backend. A sessão do Supabase é restaurada e renovada pelo cliente oficial; cada sessão precisa passar por `/api/v1/me` para entrar na aplicação.

## Comportamento integrado

- A API controla as permissões. O frontend nunca atribui função a partir de metadados ou de uma escolha do usuário.
- A lista separa o estado do cadastro do tipo (Ativo, Inativo, Pendente, Rejeitado) do estado administrativo do bem concreto (Ativo, Pendente, Rejeitado, Baixado). Reader vê apenas tipos e bens ativos; almoxarife e adm também veem rejeitados, inativos e baixados quando aplicável. O dashboard e a exportação completa percorrem todas as páginas visíveis para a conta.
- Tipos ativos são pesquisados em `GET /api/v1/inventory/types`. Almoxarifes também veem tipos rejeitados ou inativos no catálogo e acompanham o resultado das próprias solicitações. Cadastro de tipo e inclusão de bem concreto feitos pelo almoxarife começam pendentes; o adm cadastra ambos como ativos. A aprovação e a rejeição são feitas pelo adm.
- Entrada e transferência usam `POST /api/v1/inventory/movements`. A baixa solicitada pelo almoxarife usa `POST /api/v1/inventory/items/{id}/write-off-requests`; só após aprovação do adm o bem passa para `Baixado` e `Fora de uso`.
- Os formulários de entrada e edição usam seletores obrigatórios de SGB, EB e local. As opções de EB dependem do SGB escolhido, e as opções de local dependem da EB.
- A edição envia somente campos aceitos por `PATCH /api/v1/inventory/items/{id}` e, quando a localização muda, envia `sgbId`, `ebId` e `placeId` juntos.
- Histórico, aprovação e rejeição usam rotas próprias. Erros de sessão, acesso, validação e conflito são apresentados na interface.
- A opção “Exportar almoxarifado” percorre todas as páginas permitidas para a conta.

## Rotas da aplicaÃ§Ã£o

- `#/inventory/types/new`: cadastrar um novo tipo de bem.
- `#/inventory/movements/new`: registrar entrada, transferência ou solicitar a baixa de uma unidade.

## Rotas da API usadas pelo frontend

O backend `cbpmsp.api` define os caminhos e contratos. O frontend usa estas rotas:

```http
GET    /api/v1/me
PATCH  /api/v1/me
PATCH  /api/v1/me/preferences
GET    /api/v1/inventory/locations/units?q=MOG&page=0&size=10
GET    /api/v1/inventory/location-entities?level=sgb&page=0&size=100
GET    /api/v1/inventory/location-entities?level=eb&parentId={sgbId}&page=0&size=100
GET    /api/v1/inventory/location-entities?level=place&parentId={ebId}&page=0&size=100
GET    /api/v1/inventory/types?q=mang&page=0&size=25
POST   /api/v1/inventory/types
GET    /api/v1/inventory/types/requests/pending?page=0&size=100
GET    /api/v1/inventory/types/requests/rejected?page=0&size=100
GET    /api/v1/inventory/types/requests/inactive?page=0&size=100
POST   /api/v1/inventory/types/{id}/approve
POST   /api/v1/inventory/types/{id}/reject
POST   /api/v1/inventory/types/{id}/resubmit
POST   /api/v1/inventory/types/{id}/activate
POST   /api/v1/inventory/types/{id}/deactivate
GET    /api/v1/inventory/items
PATCH  /api/v1/inventory/items/{id}
POST   /api/v1/inventory/items/{id}/approve
POST   /api/v1/inventory/items/{id}/reject
GET    /api/v1/inventory/items/{id}/history?page=0&size=100
POST   /api/v1/inventory/movements
POST   /api/v1/inventory/items/{id}/write-off-requests
GET    /api/v1/inventory/write-off-requests/pending?page=0&size=100
GET    /api/v1/inventory/write-off-requests/mine?page=0&size=100
POST   /api/v1/inventory/write-off-requests/{id}/approve
POST   /api/v1/inventory/write-off-requests/{id}/reject
```

`POST /api/v1/inventory/types/{id}/reject` exige o campo `note`. A API não expõe rotas `/api/v1/catalog` nem `/api/v1/inventory` sem um segmento de recurso.

## Configuração

| Variável | Uso |
| --- | --- |
| `REACT_APP_API_BASE_URL` | URL base do backend. Padrão: `http://localhost:8081`. |
| `REACT_APP_SUPABASE_URL` | URL do Supabase Auth local ou hospedado. |
| `REACT_APP_SUPABASE_ANON_KEY` | Chave pública `anon`/publishable do Supabase. |

Nunca coloque uma service-role key no frontend. Variáveis CRA são compiladas para o bundle e ficam públicas no navegador.

## Documentação do projeto

- [Pendências e decisões de produto](PENDENCIAS_PROJETO.md): estado atual da integração e decisões ainda abertas.
- [Plano histórico do protótipo](PLANO_IMPLEMENTACAO_PROTOTIPO.md): requisitos e etapas da versão anterior, mantidos como registro histórico.
- [Componentes visuais](src/library/README.md): primitives reutilizáveis do frontend.
