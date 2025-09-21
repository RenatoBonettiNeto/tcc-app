## Front-end (Estado Atual)

Aplicação web estática servida pelo contêiner do front (ou via servidor estático local), com páginas em `frontend/public/pages` e assets em `frontend/public/assets`.

### Como executar

- Via Docker Compose (front + back):
  - `docker-compose up --build`

- Servindo localmente (qualquer servidor estático apontando para `frontend/public`).

### Configuração da API

- `assets/scripts/api/apiConfig.js` define `API_BASE_URL` (padrão: `http://localhost:8000/api`).
- `apiFetch` inclui `credentials: 'include'` para autenticação baseada em cookies.
