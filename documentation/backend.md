# Back-end

API REST em Node.js com Express 5 e Sequelize sobre PostgreSQL. Roda na porta 8000, e todas as rotas usam o prefixo `/api`.

## Como executar

- **Com Docker Compose:** `docker compose up --build` na raiz do projeto. Veja o [README principal](../README.md) para configurar o `.env`.
- **Sem Docker:**

  ```bash
  cd backend
  cp .env-example .env   # ajuste as variáveis do banco
  npm install
  npm run dev            # ou npm start, sem recarregar ao salvar
  ```

Na inicialização, o Sequelize cria e atualiza as tabelas de acordo com os modelos (`sync({ alter: true })`).

## Organização do código

| Pasta | Responsabilidade |
| --- | --- |
| `src/routes/` | Define as rotas e os middlewares de cada recurso |
| `src/controllers/` | Lê a requisição, chama o serviço e monta a resposta |
| `src/services/` | Regras de negócio e acesso aos modelos |
| `src/models/` | Modelos do Sequelize e seus relacionamentos |
| `src/middleware/` | Autenticação, acesso de recrutador, campos obrigatórios e upload |
| `src/utils/` | Validações e respostas de erro no formato Problem Details |
| `src/constants/` | Tipos de documento aceitos, com extensões e formatos permitidos |
| `src/config/` | Conexão com o banco e sincronização dos modelos |

## Autenticação e perfis

- O login gera um JWT com validade de 1 hora, guardado no cookie `token` (`httpOnly`).
- `authMiddleware` exige uma sessão válida.
- `requireRecruiter` libera a rota apenas para usuários do tipo recrutador (`R`).
- Colaboradores (`C`) começam bloqueados e são liberados pelo recrutador em `PATCH /api/usuarios/:id/situacao`.

## Recursos da API

| Prefixo | Recurso | Principais operações |
| --- | --- | --- |
| `/api/usuarios` | Usuários e sessão | Cadastro, login, logout, dados do usuário logado, alteração de senha, formulário de engajamento e liberação de colaboradores |
| `/api/dashboard` | Painel inicial | Resumo com indicadores |
| `/api/departamentos` | Departamentos | Listagem, consulta, cadastro, edição, inativação, reativação e exclusão |
| `/api/cargos` | Cargos | Listagem, consulta, cadastro com competências, edição, inativação, reativação e exclusão |
| `/api/skills` | Competências | Listagem, consulta, cadastro, edição, inativação, reativação e exclusão |
| `/api/funcionarios` | Funcionários | Cadastro, listagem, opções dos formulários, vínculo com usuários, documentos e revisão, inativação e reativação |
| `/api/vagas` | Vagas internas | Publicação, listagem, consulta, edição e candidaturas da vaga |
| `/api/candidaturas` | Candidaturas | Candidatar-se, listar as próprias candidaturas e desistir |
| `/api/arquivos` | Documentos do usuário | Envio, listagem, download, definição do documento principal e exclusão |

Os erros seguem o formato Problem Details, com `status`, `title` e `detail`.

## Envio de arquivos

O upload usa Multer e aceita somente os tipos de documento configurados em `src/constants/documents.js`, como currículo (PDF ou Word), certificado e diploma. Os arquivos ficam na pasta `uploads/`, que não é versionada.

## CORS

Por padrão, a API aceita requisições do front-end em `http://localhost:3000`, com cookies (`credentials: true`). Para liberar outros endereços, informe-os na variável `CORS_ORIGINS`, separados por vírgula.
