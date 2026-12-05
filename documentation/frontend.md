# Front-end

Aplicação web em HTML, CSS e JavaScript, sem framework. Um servidor Express simples entrega os arquivos de `frontend/public` na porta 3000 e redireciona a raiz para a tela de login.

## Como executar

- **Com Docker Compose:** `docker compose up --build` na raiz do projeto.
- **Sem Docker:**

  ```bash
  cd frontend
  npm install
  npm start
  ```

Depois, acesse http://localhost:3000.

## Telas

| Página | Uso |
| --- | --- |
| `login.html` | Entrada no sistema |
| `register.html` | Cadastro de recrutador ou colaborador |
| `homepage.html` | Resumo e formulário de engajamento do primeiro acesso |
| `departments.html` | Departamentos em tabela ou árvore, com busca e filtros |
| `roles.html` | Cargos e competências exigidas |
| `skills.html` | Cadastro de competências |
| `employees.html` | Funcionários, com modal de cadastro em abas e documentos |
| `vacancy.html` | Publicação e manutenção de vagas internas |
| `job-detail.html` | Vagas disponíveis para colaboradores, detalhes e candidatura |
| `career-map.html` | Mapa de cargos e departamentos ativos |
| `profile.html` | Dados do usuário e seus documentos |
| `header.html` | Menu de navegação compartilhado |

## Organização

- `public/pages/`: telas da aplicação.
- `public/assets/scripts/`: um script por tela, além de `header.js` e `padrao.js`, com comportamentos comuns.
- `public/assets/styles/`: um arquivo de estilos por tela, além de `padrao.css`.
- `public/assets/images/`: logo e ícones.

## Comunicação com a API

- `assets/scripts/api/apiConfig.js` define `API_BASE_URL`, que por padrão é `http://localhost:8000/api`.
- `assets/scripts/api/apiFetch.js` centraliza as chamadas e envia `credentials: 'include'`, para que o cookie de sessão acompanhe cada requisição.

Para apontar para outro endereço da API, altere `API_BASE_URL`.
