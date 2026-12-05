# Gestão de Pessoas e Recrutamento Interno (TCC)

Aplicação web para gerenciamento profissional de funcionários e automação de processos de RH, desenvolvida como Trabalho de Conclusão de Curso do Bacharelado em Sistemas de Informação da UNIBAVE. O trabalho foi aprovado com nota máxima.

A aplicação reúne, em um só lugar, a estrutura da empresa (departamentos, cargos e competências), o cadastro de funcionários com seus documentos e o recrutamento interno, com publicação de vagas e candidaturas dos colaboradores.

> 🇺🇸 English summary at the end of this file.

## Funcionalidades

### Acesso

- Cadastro de usuários como **recrutador** ou **colaborador**.
- Login com sessão em cookie (JWT), alteração de senha e logout.
- Colaboradores novos só acessam o sistema depois de liberados por um recrutador.

### Painel inicial

- Resumo com indicadores de funcionários, colaboradores e vagas dos departamentos de interesse.
- Formulário de engajamento, preenchido pelo colaborador no primeiro acesso.

### Estrutura organizacional

- **Departamentos:** cadastro, edição, departamento pai, busca, filtros por status, visualização em tabela ou árvore, inativação, reativação e exclusão.
- **Cargos:** cadastro vinculado a um departamento, competências exigidas, filtros, inativação e reativação.
- **Skills:** cadastro das competências usadas nos cargos.
- **Mapa de carreira:** visão dos cargos e departamentos ativos.

### Funcionários

- Cadastro em um modal com abas: dados pessoais, contato, localização, vínculo organizacional, trabalho, mobilidade interna e observações.
- Vínculo entre o funcionário e o usuário que acessa o sistema.
- Busca por nome, CPF ou e-mail, filtros e paginação.
- Documentos do funcionário (currículo, certificados, diplomas e outros), com revisão pelo RH e download.

### Recrutamento interno

- Publicação e manutenção de vagas internas pelo recrutador.
- Lista de vagas para os colaboradores, com filtro por cargo de interesse e detalhes de cada vaga.
- Candidatura com envio de documentos e acompanhamento das próprias candidaturas.

### Perfil

- Dados do usuário autenticado e do funcionário vinculado.
- Envio e organização dos próprios documentos, com escolha do currículo principal.

## Tecnologias

| Camada | Tecnologias |
| --- | --- |
| Back-end | Node.js, Express 5, Sequelize, PostgreSQL, JWT, bcrypt, Multer |
| Front-end | HTML, CSS e JavaScript, servidos por Express |
| Infraestrutura | Docker e Docker Compose |
| Testes | Testes E2E com Playwright no repositório [playwright-e2e-framework](https://github.com/RenatoBonettiNeto/playwright-e2e-framework) |

## Estrutura

```text
tcc-app
├── backend/
│   ├── server.js            # inicialização da API (porta 8000)
│   └── src/
│       ├── config/          # conexão com o banco e sincronização dos modelos
│       ├── models/          # modelos do Sequelize
│       ├── routes/          # rotas da API, com o prefixo /api
│       ├── controllers/     # entrada e saída das requisições
│       ├── services/        # regras de negócio
│       ├── middleware/      # autenticação, perfil de recrutador, validação e upload
│       └── utils/           # validações e respostas de erro padronizadas
├── frontend/
│   ├── server.js            # servidor das páginas (porta 3000)
│   └── public/
│       ├── pages/           # telas da aplicação
│       └── assets/          # scripts, estilos e imagens
├── documentation/           # guias do back-end e do front-end
└── docker-compose.yml       # front-end, back-end e PostgreSQL
```

## Como executar

### Com Docker Compose (recomendado)

Pré-requisito: Docker e Docker Compose.

1. Clone o repositório:

   ```bash
   git clone https://github.com/RenatoBonettiNeto/tcc-app.git
   cd tcc-app
   ```

2. Crie o arquivo `.env` na raiz, a partir do exemplo do back-end:

   ```bash
   cp backend/.env-example .env
   ```

3. No `.env`, troque `DB_HOST=localhost` por `DB_HOST=db`, que é o nome do serviço do banco no Docker Compose. Defina também uma senha e um `JWT_SECRET` próprios.

4. Suba os serviços:

   ```bash
   docker compose up --build
   ```

5. Acesse:
   - Aplicação: http://localhost:3000 (abre a tela de login)
   - API: http://localhost:8000/api

As tabelas são criadas e atualizadas automaticamente pelo Sequelize na inicialização da API.

### Sem Docker

Pré-requisitos: Node.js 18 ou superior e um PostgreSQL acessível.

```bash
# API
cd backend
cp .env-example .env   # ajuste as variáveis do banco
npm install
npm run dev

# Front-end, em outro terminal
cd frontend
npm install
npm start
```

## Variáveis de ambiente

| Variável | Exemplo | Uso |
| --- | --- | --- |
| `DB_NAME` | `database` | Nome do banco |
| `DB_USER` | `postgres` | Usuário do banco |
| `DB_PASSWORD` | `password` | Senha do banco |
| `DB_HOST` | `db` no Docker, `localhost` sem Docker | Endereço do banco |
| `DB_PORT` | `5432` | Porta do banco |
| `JWT_SECRET` | uma frase longa e aleatória | Assinatura dos tokens de sessão |
| `CORS_ORIGINS` | `http://localhost:3000` | Opcional. Endereços do front-end aceitos pela API, separados por vírgula |

Os valores do arquivo de exemplo servem apenas para desenvolvimento local.

## Primeiro acesso

1. Abra http://localhost:3000 e clique em cadastrar.
2. Crie um usuário do tipo **recrutador** para ter acesso às telas de gestão.
3. Usuários do tipo **colaborador** precisam ser liberados por um recrutador antes do primeiro login.

## Testes

Os testes End-to-End da aplicação ficam em um repositório separado, o [playwright-e2e-framework](https://github.com/RenatoBonettiNeto/playwright-e2e-framework). Ele cobre cadastro, login, departamentos, cargos, funcionários e consultas, com Page Object Model e dados preparados via API.

## Documentação

- [Visão geral](documentation/README.md)
- [Back-end e API](documentation/backend.md)
- [Front-end](documentation/frontend.md)

## Autor

**Renato Bonetti Neto**, Analista de Qualidade de Software (QA)

- [LinkedIn](https://www.linkedin.com/in/renato-bonetti-neto/)
- [Portfólio](https://renatobonettineto.github.io/)

---

## 🇺🇸 English summary

People management and internal recruitment web application, developed as my capstone project for the Information Systems bachelor's degree at UNIBAVE (graded with the highest score).

- Departments, roles, skills and a career map
- Employee records with a multi-tab form and document review
- Internal job postings and applications for employees
- Recruiter and collaborator profiles, with JWT cookie sessions
- Node.js, Express, Sequelize, PostgreSQL, plain HTML/CSS/JS and Docker Compose

To run it, copy `backend/.env-example` to `.env` in the project root, set `DB_HOST=db`, then run `docker compose up --build` and open http://localhost:3000. End-to-end tests live in [playwright-e2e-framework](https://github.com/RenatoBonettiNeto/playwright-e2e-framework).
