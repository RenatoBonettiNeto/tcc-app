## Back-end (Estado Atual)

Este serviço expõe a API HTTP da aplicação e usa Node.js + Express com Sequelize (PostgreSQL). O servidor roda na porta 8000 e, por padrão, atende em `http://localhost:8000` com prefixo `/api`.

### Como executar

- Via Docker Compose (recomendado durante o desenvolvimento):
  - `docker-compose up --build`

- Via Node local (se já possuir as dependências configuradas):
  - `cd backend`
  - `npm install`
  - `npm start`

### Configuração

- CORS habilitado para `http://localhost:3000` (e um IP LAN configurado).
- Autenticação via cookies (todas as rotas de vagas exigem `authMiddleware`).
- Base da API utilizada pelo front-end: `http://localhost:8000/api`.