# Documentação do projeto

Guias técnicos do tcc-app. Para a visão geral, as funcionalidades e o passo a passo de instalação, consulte o [README principal](../README.md).

## Visão geral

A aplicação tem três partes, que sobem juntas pelo Docker Compose:

| Serviço | Porta | Descrição |
| --- | --- | --- |
| `frontend` | 3000 | Páginas HTML, CSS e JavaScript servidas por Express |
| `backend` | 8000 | API REST em Node.js e Express, com o prefixo `/api` |
| `db` | 5432 | PostgreSQL 15, com os dados guardados no volume `pgdata` |

O front-end chama a API com `fetch`, enviando o cookie de sessão em todas as requisições. A API valida o token, aplica as regras de negócio e grava os dados no PostgreSQL pelo Sequelize.

## Guias

- [Back-end e API](backend.md): organização do código, autenticação, rotas e envio de arquivos.
- [Front-end](frontend.md): páginas, scripts e configuração do endereço da API.
