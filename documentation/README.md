# Documentação do Projeto

Este repositório contém um back-end em Node.js/Express com Sequelize e um front-end estático (HTML/CSS/JS). A comunicação é feita via API REST sob o prefixo `/api`.

## Como executar com Docker Compose

1. Configure as variáveis de ambiente necessárias (banco, etc.)
2. Rode: `docker-compose up --build`

O back-end sobe em `http://localhost:8000` (API em `http://localhost:8000/api`). O front-end em `http://localhost:3000` (conforme o compose atual).

## Estrutura

- `backend/`: API Node.js/Express.
- `frontend/public/`: páginas e assets estáticos.
- `documentation/`: guias e documentação por área.

## Guias

- Back-end: `documentation/backend.md`
- Front-end: `documentation/frontend.md`