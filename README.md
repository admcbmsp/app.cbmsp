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
- A lista usa filtros suportados pelo backend e páginas de 25 itens. O dashboard e a exportação completa percorrem todas as páginas visíveis para a conta.
- O formulário seleciona um registro aprovado do catálogo. Quantidade, autor, status inicial e timestamps pertencem ao servidor.
- Histórico, aprovação e rejeição usam rotas próprias. Erros de sessão, acesso, validação e conflito são apresentados na interface.
- O export da tabela cobre a página atual; a opção “Exportar almoxarifado” percorre todas as páginas permitidas.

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
